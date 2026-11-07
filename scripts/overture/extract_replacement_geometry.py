"""Cut balanced (1%) runtime geometry for replacement jurisdictions.

For every jurisdiction in a replacement config, this selects the playable
division areas from one pinned Overture release (preferring a land-only area and
falling back to a combined land-and-territorial one), simplifies them with
mapshaper, and writes a small retained snapshot to data/canonical/geometry/.
The raw GeoJSON lives in a temporary directory and is never checked in.

    python scripts/overture/extract_replacement_geometry.py \
        --config data/canonical/bakeoff/replacement-config-2026-10-21.0.json \
        --release data/canonical/releases/2026-10-21.0.json \
        --extract data/canonical/extracts/overture-2026-10-21.0.json
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

try:
    import duckdb
except ImportError as error:  # pragma: no cover - actionable CLI failure
    raise SystemExit(
        "DuckDB is required. Run `python -m pip install -r "
        "scripts/overture/requirements.txt` (or `py -m pip ...` on Windows)."
    ) from error

sys.path.insert(0, str(Path(__file__).resolve().parent))
from import_bakeoff import playable_for_jurisdiction, read_json, sql_strings  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
MAPSHAPER = ROOT / "node_modules/mapshaper/bin/mapshaper"
OUTPUT_DIR = ROOT / "data/canonical/geometry"
TIERS = {
    "detail": ("overture-detail", "2%"),
    "balanced": ("overture-balanced", "1%"),
    "compact": ("overture-compact", "0.5%"),
}


def run_mapshaper(source: Path, destination: Path, simplification: str) -> str:
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is required to run mapshaper.")
    result = subprocess.run(
        [
            node, str(MAPSHAPER), str(source),
            "-filter-fields", "id,division_id,country,region,name",
            "-simplify", simplification, "keep-shapes",
            "-o", "format=topojson", "quantization=1000000", "force", str(destination),
        ],
        cwd=ROOT, text=True, capture_output=True,
    )
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or "mapshaper failed")
    return result.stdout + result.stderr


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--config", type=Path, required=True)
    parser.add_argument("--release", type=Path, required=True)
    parser.add_argument("--extract", type=Path, required=True)
    parser.add_argument("--out-dir", type=Path, default=OUTPUT_DIR)
    parser.add_argument("--only", help="Comma-separated jurisdiction ids to extract")
    parser.add_argument(
        "--tier",
        default="balanced",
        help="Comma-separated simplification tiers cut from one scan "
        "(detail, balanced, compact; default: balanced).",
    )
    args = parser.parse_args()
    tier_names = args.tier.split(",")
    unknown_tiers = [name for name in tier_names if name not in TIERS]
    if unknown_tiers:
        raise RuntimeError(f"Unknown tiers: {unknown_tiers}")

    config = read_json(args.config)
    release = read_json(args.release)
    extract = read_json(args.extract)
    if not (config["releaseId"] == release["releaseId"] == extract["source"]["releaseId"]):
        raise RuntimeError("Config, release pin and extract must name the same release")
    if not MAPSHAPER.exists():
        raise RuntimeError("Run npm install before extracting geometry")

    only = set(args.only.split(",")) if args.only else None
    area_uri = release["collections"]["division_area"]["s3Uri"]
    connection = duckdb.connect()
    connection.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    connection.execute("INSTALL spatial; LOAD spatial;")
    jurisdiction_configs = {item["id"]: item for item in config["jurisdictions"]}
    args.out_dir.mkdir(parents=True, exist_ok=True)

    def sql_path(path: Path) -> str:
        return str(path).replace("'", "''").replace("\\", "/")

    selected = []
    for jurisdiction in extract["jurisdictions"]:
        if only and jurisdiction["id"] not in only:
            continue
        job = jurisdiction_configs[jurisdiction["id"]]
        ids = sorted(
            candidate["overtureId"]
            for candidate in jurisdiction["divisions"]
            if playable_for_jurisdiction(candidate, job)
        )
        if not ids:
            raise RuntimeError(f"{jurisdiction['id']}: no playable divisions in the extract")
        selected.append((jurisdiction, job, ids))

    with tempfile.TemporaryDirectory(prefix="subdivision-quiz-geometry-") as temp:
        temp_dir = Path(temp)

        # One scan of the area table for the whole batch; each country is then cut from
        # the local copy, so the cost does not grow with the number of countries.
        all_ids = sorted({division_id for _, _, ids in selected for division_id in ids})
        all_countries = sorted({code for _, job, _ in selected for code in job["countryCodes"]})
        local_areas = temp_dir / "areas.parquet"
        connection.execute(
            f"""
            COPY (
              WITH ranked AS (
                SELECT id, division_id, country, region, names.primary AS name, geometry,
                       row_number() OVER (
                         PARTITION BY division_id
                         ORDER BY CASE
                           WHEN is_land AND NOT is_territorial THEN 0
                           WHEN is_land THEN 1
                           ELSE 2
                         END, id
                       ) AS geometry_rank
                FROM read_parquet('{area_uri}', hive_partitioning=1)
                WHERE country IN ({sql_strings(all_countries)})
                  AND division_id IN ({sql_strings(all_ids)})
              )
              SELECT id, division_id, country, region, name, geometry
              FROM ranked WHERE geometry_rank = 1
            ) TO '{sql_path(local_areas)}' (FORMAT PARQUET)
            """
        )
        print(f"Scanned areas for {len(selected)} jurisdictions", flush=True)

        for jurisdiction, job, ids in selected:
            source_path = temp_dir / f"{jurisdiction['id']}.geojson"
            connection.execute(
                f"""
                COPY (
                  SELECT id, division_id, country, region, name, geometry
                  FROM read_parquet('{sql_path(local_areas)}')
                  WHERE division_id IN ({sql_strings(ids)})
                  ORDER BY division_id
                ) TO '{sql_path(source_path)}' WITH (FORMAT GDAL, DRIVER 'GeoJSON', SRS 'EPSG:4326')
                """
            )
            raw = json.loads(source_path.read_text(encoding="utf-8"))
            if len(raw["features"]) != len(ids):
                raise RuntimeError(
                    f"{jurisdiction['id']}: expected {len(ids)} areas, got {len(raw['features'])}"
                )

            for tier_name in tier_names:
                tier_id, simplification = TIERS[tier_name]
                output_path = temp_dir / f"{jurisdiction['id']}.{tier_name}.topo.json"
                log = run_mapshaper(source_path, output_path, simplification)
                unrepaired = re.search(r"(\d+) intersections could not be repaired", log)
                topology = read_json(output_path)
                geometries = next(iter(topology["objects"].values()))["geometries"]
                if len(geometries) != len(ids):
                    raise RuntimeError(f"{jurisdiction['id']}: simplification dropped features")
                write_topology(
                    topology, geometries, tier_id, simplification, unrepaired, release, job, args.out_dir
                )


def write_topology(topology, geometries, tier_id, simplification, unrepaired, release, job, out_dir):
    topology["metadata"] = {
        "purpose": "retained-runtime-geometry-source",
        "source": "overture-divisions",
        "release": release["releaseId"],
        "license": "ODbL-1.0",
        "licenseUrl": "https://opendatacommons.org/licenses/odbl/1-0/",
        "tier": tier_id,
        "simplification": simplification,
        "variantPolicy": "prefer land; fall back to combined land-and-territorial",
        "derivedFrom": f"overture {release['releaseId']} division_area",
        "featureCount": len(geometries),
        "unrepairedIntersections": int(unrepaired.group(1)) if unrepaired else 0,
        "geometrySha256": hashlib.sha256(
            json.dumps(topology["arcs"], separators=(",", ":")).encode()
        ).hexdigest(),
    }
    destination = out_dir / f"{job['adm0Code']}.{tier_id}.topo.json"
    destination.write_text(
        json.dumps(topology, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(
        f"{job['adm0Code']}: {len(geometries)} features, "
        f"{destination.stat().st_size / 1024:.1f} KiB, "
        f"{topology['metadata']['unrepairedIntersections']} unrepaired intersections"
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as error:  # pragma: no cover - CLI diagnostics
        print(f"Replacement geometry extraction failed: {error}", file=sys.stderr)
        raise
