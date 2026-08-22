"""Build a bounded Japan geometry bake-off from one pinned Overture release.

The raw GeoJSON is created in a temporary directory and is never checked in.
Only aggressively simplified, non-production comparison assets are retained.
"""

from __future__ import annotations

import gzip
import json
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


ROOT = Path(__file__).resolve().parents[2]
RELEASE_PATH = ROOT / "data/canonical/overture-release.json"
IDENTITY_PATH = ROOT / "data/canonical/identities/japan.json"
OUTPUT_DIR = ROOT / "benchmarks/geometry-bakeoff/japan/assets"
REPORT_PATH = ROOT / "docs/data-foundation/japan-geometry-bakeoff.md"
MAPSHAPER = ROOT / "node_modules/mapshaper/bin/mapshaper"
MEASURE_SCRIPT = ROOT / "scripts/overture/measure_geometry.mjs"
TIERS = [
    ("overture-detail", "2%"),
    ("overture-balanced", "1%"),
    ("overture-compact", "0.5%"),
]


def read_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def run(command: list[str]) -> None:
    result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True)
    if result.stdout.strip():
        print(result.stdout.strip())
    if result.stderr.strip():
        print(result.stderr.strip(), file=sys.stderr)
    if result.returncode:
        raise RuntimeError(f"Command failed ({result.returncode}): {' '.join(command)}")


def mapshaper_command(input_path: Path, output_path: Path, *operations: str) -> None:
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is required to run mapshaper.")
    run(
        [
            node,
            str(MAPSHAPER),
            str(input_path),
            *operations,
            "-o",
            "format=topojson",
            "quantization=1000000",
            "force",
            str(output_path),
        ]
    )


def add_metadata(path: Path, release_id: str, tier: str, simplification: str) -> None:
    topology = read_json(path)
    topology["metadata"] = {
        "purpose": "non-production-geometry-bakeoff",
        "source": "overture-divisions",
        "release": release_id,
        "license": "ODbL-1.0",
        "licenseUrl": "https://opendatacommons.org/licenses/odbl/1-0/",
        "country": "JP",
        "variantPolicy": "prefer land; fall back to combined land-and-territorial",
        "tier": tier,
        "simplification": simplification,
    }
    path.write_text(
        json.dumps(topology, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


def query_overture(source_path: Path, release: dict[str, Any]) -> dict[str, Any]:
    area_uri = release["collections"]["division_area"]["s3Uri"]
    connection = duckdb.connect()
    connection.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    connection.execute("INSTALL spatial; LOAD spatial;")
    selection = f"""
        WITH ranked AS (
          SELECT id, division_id, region, names.primary AS name,
                 is_land, is_territorial, geometry,
                 row_number() OVER (
                   PARTITION BY division_id
                   ORDER BY CASE
                     WHEN is_land AND NOT is_territorial THEN 0
                     WHEN is_land THEN 1
                     ELSE 2
                   END, id
                 ) AS geometry_rank
          FROM read_parquet('{area_uri}', hive_partitioning=1)
          WHERE country = 'JP'
            AND subtype = 'region'
            AND admin_level = 1
        )
    """
    stats_cursor = connection.execute(
        selection
        + """
        SELECT count(*) AS feature_count,
               sum(ST_NPoints(geometry)) AS vertex_count,
               sum(octet_length(ST_AsWKB(geometry))) AS wkb_bytes,
               min(ST_NPoints(geometry)) AS minimum_feature_vertices,
               max(ST_NPoints(geometry)) AS maximum_feature_vertices,
               sum(CASE WHEN is_land THEN 1 ELSE 0 END) AS land_count,
               sum(CASE WHEN is_territorial THEN 1 ELSE 0 END) AS territorial_count
        FROM ranked
        WHERE geometry_rank = 1
        """
    )
    columns = [item[0] for item in stats_cursor.description]
    stats = dict(zip(columns, stats_cursor.fetchone()))
    output_sql_path = str(source_path).replace("'", "''").replace("\\", "/")
    connection.execute(
        f"""
        COPY (
          {selection}
          SELECT id, division_id, region, name, geometry
          FROM ranked
          WHERE geometry_rank = 1
          ORDER BY region
        ) TO '{output_sql_path}'
        WITH (FORMAT GDAL, DRIVER 'GeoJSON', SRS 'EPSG:4326')
        """
    )
    connection.close()

    raw = source_path.read_bytes()
    return {
        **stats,
        "geojsonBytes": len(raw),
        "geojsonGzipBytes": len(gzip.compress(raw, compresslevel=9)),
    }


def validate_source_crosswalk(source_path: Path) -> None:
    source = read_json(source_path)
    actual = {
        feature.get("properties", {}).get("region")
        for feature in source.get("features", [])
        if feature.get("properties", {}).get("region")
    }
    identity_registry = read_json(IDENTITY_PATH)
    expected = {
        identifier["value"]
        for identity in identity_registry["identities"]
        for identifier in identity["matchIdentifiers"]
        if identifier["system"] == "iso-3166-2"
    }
    if actual != expected:
        missing = sorted(expected - actual)
        extra = sorted(actual - expected)
        raise RuntimeError(
            f"Japan geometry crosswalk mismatch; missing={missing}, extra={extra}"
        )


def measure_assets(paths: list[tuple[str, Path]]) -> list[dict[str, Any]]:
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is required to measure generated geometry.")
    command = [node, str(MEASURE_SCRIPT)]
    for label, path in paths:
        command.extend([label, str(path)])
    result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError(result.stderr.strip() or "Geometry measurement failed")
    return json.loads(result.stdout)


def format_bytes(value: int) -> str:
    if value >= 1024 * 1024:
        return f"{value / (1024 * 1024):.2f} MiB"
    return f"{value / 1024:.1f} KiB"


def render_report(metrics: dict[str, Any]) -> str:
    baseline = metrics["candidates"][0]
    rows = []
    for candidate in metrics["candidates"]:
        ratio = candidate["renderedCoordinatePositions"] / baseline["renderedCoordinatePositions"]
        retention = candidate["renderedCoordinatePositions"] / metrics["rawSource"]["vertex_count"]
        retention_text = (
            "—" if candidate["label"] == "natural-earth-current" else f"{retention:.2%}"
        )
        rows.append(
            "| {label} | {features} | {vertices:,} | {ratio:.1f}× | {retention} | "
            "{decoded} | {gzip} | {path:.3f} ms |".format(
                label=candidate["label"],
                features=candidate["featureCount"],
                vertices=candidate["renderedCoordinatePositions"],
                ratio=ratio,
                retention=retention_text,
                decoded=format_bytes(candidate["decodedBytes"]),
                gzip=format_bytes(candidate["gzipBytes"]),
                path=candidate["medianPathGenerationMs"],
            )
        )

    source = metrics["rawSource"]
    return f"""# Japan Overture geometry bake-off

This is a non-production experiment generated from pinned Overture Divisions
release `{metrics['releaseId']}`. It compares the current Natural Earth map with
three aggressively simplified versions of one selected Overture geometry per
prefecture. No bake-off geometry is loaded by the quiz.

## Raw source

| Check | Result |
| --- | ---: |
| Selected prefectures | {source['feature_count']} |
| Raw coordinate vertices | {source['vertex_count']:,} |
| Raw WKB geometry | {format_bytes(source['wkb_bytes'])} |
| Temporary GeoJSON | {format_bytes(source['geojsonBytes'])} |
| Temporary GeoJSON, gzip | {format_bytes(source['geojsonGzipBytes'])} |
| Smallest prefecture geometry | {source['minimum_feature_vertices']:,} vertices |
| Largest prefecture geometry | {source['maximum_feature_vertices']:,} vertices |
| Land-only selections | {source['land_count'] - source['territorial_count']} |
| Combined land/territorial fallbacks | {source['territorial_count']} |

The raw GeoJSON is deliberately temporary and is not committed. Selection
prefers a land-only area and falls back to a combined land-and-territorial area
when the release does not provide a separate land polygon.

## Generated candidates

| Candidate | Features | Rendered vertices | vs current | Raw vertices retained | Decoded file | Gzip | Median Node SVG path build |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
{chr(10).join(rows)}

These timings are comparative microbenchmarks over 30 warm iterations, not user
latency measurements. Open `benchmarks/geometry-bakeoff/japan/index.html`
through Vite for the four-panel visual and browser measurements.

## Visual finding

At the full-country quiz scale, the 1% balanced tier retains the substantially
richer coastline and island chain visible in the 2% detail tier, while cutting
the detail tier's rendered vertices and gzip size almost in half. The 0.5%
compact tier is still much richer than the current map but removes more small
island detail. The balanced tier is therefore the leading candidate for a
runtime experiment, not an approved production replacement. Overture also
retains more remote islands, expanding the fitted extent and making the main
islands slightly smaller; a production trial must assess insets, markers, or
framing so geographic honesty does not reduce playability.

## Initial decision boundary

- Raw Overture is not a runtime candidate.
- Every candidate must keep 47 separately playable prefectures.
- Natural Earth remains production geometry until island retention, borders,
  file size, browser rendering, and interaction feedback have been reviewed.
- A selected Overture tier would still be emitted as project-owned TopoJSON;
  the browser would never read GeoParquet or raw source GeoJSON.

## Rebuild

Run `npm run overture:geometry-bakeoff`. The command queries only Japan's 47
first-level area records from the pinned release, uses a temporary raw file,
and overwrites only the non-production assets in
`benchmarks/geometry-bakeoff/japan/assets/` plus this report. Overture's public
release retention is finite, so the checked-in candidates and measurements are
also the retained review artifact; rebuilding later may require an archived
copy of the pinned source release.
"""


def main() -> None:
    release = read_json(RELEASE_PATH)
    if release.get("releaseId") != "2026-08-19.0":
        raise RuntimeError("Geometry bake-off must remain pinned to 2026-08-19.0")
    if not MAPSHAPER.exists():
        raise RuntimeError("Run npm install before building the geometry bake-off")

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="subdivision-quiz-overture-") as temp:
        temp_dir = Path(temp)
        source_path = temp_dir / "overture-japan.geojson"
        raw_stats = query_overture(source_path, release)
        validate_source_crosswalk(source_path)

        baseline_path = OUTPUT_DIR / "natural-earth-current.topo.json"
        mapshaper_command(
            ROOT / "public/data/admin1.topo.json",
            baseline_path,
            "-filter",
            "adm0_a3 == 'JPN' && name != ''",
            "-filter-fields",
            "adm1_code,iso_3166_2,name",
        )
        add_metadata(
            baseline_path,
            release["releaseId"],
            "natural-earth-current",
            "existing production simplification",
        )

        generated: list[tuple[str, Path]] = [("natural-earth-current", baseline_path)]
        for tier, percentage in TIERS:
            output_path = OUTPUT_DIR / f"{tier}.topo.json"
            mapshaper_command(
                source_path,
                output_path,
                "-filter-fields",
                "id,division_id,region,name",
                "-clean",
                "-simplify",
                percentage,
                "keep-shapes",
            )
            add_metadata(output_path, release["releaseId"], tier, percentage)
            generated.append((tier, output_path))

    candidates = measure_assets(generated)
    if any(candidate["featureCount"] != 47 for candidate in candidates):
        raise RuntimeError("Every Japan geometry candidate must retain 47 features")
    baseline_vertices = candidates[0]["renderedCoordinatePositions"]
    for candidate, (_, candidate_path) in zip(candidates, generated, strict=True):
        candidate["file"] = candidate_path.relative_to(ROOT).as_posix()
        candidate["vertexRatioToCurrent"] = round(
            candidate["renderedCoordinatePositions"] / baseline_vertices, 3
        )
        candidate["rawVertexRetention"] = round(
            candidate["renderedCoordinatePositions"] / raw_stats["vertex_count"], 6
        )

    metrics = {
        "schemaVersion": "1.0.0",
        "purpose": "non-production-geometry-bakeoff",
        "releaseId": release["releaseId"],
        "license": "ODbL-1.0",
        "country": "JP",
        "rawSource": raw_stats,
        "candidates": candidates,
    }
    metrics_path = OUTPUT_DIR / "metrics.json"
    metrics_path.write_text(
        json.dumps(metrics, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    REPORT_PATH.write_text(render_report(metrics), encoding="utf-8")
    print(
        f"Wrote Japan geometry bake-off: {raw_stats['vertex_count']:,} raw vertices; "
        + ", ".join(
            f"{candidate['label']}={candidate['renderedCoordinatePositions']:,}"
            for candidate in candidates
        )
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as error:  # pragma: no cover - CLI diagnostics
        print(f"Geometry bake-off failed: {error}", file=sys.stderr)
        raise
