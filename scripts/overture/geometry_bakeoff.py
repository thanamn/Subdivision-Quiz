"""Build bounded geometry bake-offs from one pinned Overture release.

The raw GeoJSON is created in a temporary directory and is never checked in.
Only aggressively simplified, non-production comparison assets are retained.
"""

from __future__ import annotations

import argparse
import gzip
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


ROOT = Path(__file__).resolve().parents[2]
RELEASE_PATH = ROOT / "data/canonical/overture-release.json"
IDENTITY_PATH = ROOT / "data/canonical/identities/japan.json"
COUNTRY_CATALOG_PATH = ROOT / "public/data/country-regions.json"
WORLD_COUNTRIES_PATH = ROOT / "node_modules/world-countries/countries.json"
OUTPUT_ROOT = ROOT / "benchmarks/geometry-bakeoff"
REPORT_ROOT = ROOT / "docs/data-foundation"
MAPSHAPER = ROOT / "node_modules/mapshaper/bin/mapshaper"
MEASURE_SCRIPT = ROOT / "scripts/overture/measure_geometry.mjs"
TIERS = [
    ("overture-detail", "2%"),
    ("overture-balanced", "1%"),
    ("overture-compact", "0.5%"),
]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--scope",
        choices=("japan", "asia"),
        default="japan",
        help="Bounded comparison scope to generate (default: japan).",
    )
    return parser.parse_args()


def read_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def load_scope(scope_id: str) -> dict[str, Any]:
    if scope_id == "japan":
        return {
            "id": "japan",
            "label": "Japan",
            "unitLabel": "prefectures",
            "alpha3Codes": ["JPN"],
            "alpha2Codes": ["JP"],
            "unmappedCatalogCodes": [],
            "adminLevels": [1],
            "expectedFeatureCount": 47,
            "identityPath": IDENTITY_PATH,
        }

    catalog = read_json(COUNTRY_CATALOG_PATH)
    world_countries = json.loads(WORLD_COUNTRIES_PATH.read_text(encoding="utf-8"))
    alpha2_by_alpha3 = {
        country["cca3"]: country["cca2"]
        for country in world_countries
        if country.get("cca2") and country.get("cca3")
    }
    alpha3_codes = sorted(
        code for code, entry in catalog.items() if entry.get("region") == "Asia"
    )
    alpha2_codes = sorted(
        {alpha2_by_alpha3[code] for code in alpha3_codes if code in alpha2_by_alpha3}
    )
    return {
        "id": "asia",
        "label": "Asia",
        "unitLabel": "first-level region candidates",
        "alpha3Codes": alpha3_codes,
        "alpha2Codes": alpha2_codes,
        "unmappedCatalogCodes": sorted(
            code for code in alpha3_codes if code not in alpha2_by_alpha3
        ),
        "adminLevels": None,
        "expectedFeatureCount": None,
        "identityPath": None,
    }


def run(command: list[str]) -> str:
    result = subprocess.run(command, cwd=ROOT, text=True, capture_output=True)
    if result.stdout.strip():
        print(result.stdout.strip())
    if result.stderr.strip():
        print(result.stderr.strip(), file=sys.stderr)
    if result.returncode:
        raise RuntimeError(f"Command failed ({result.returncode}): {' '.join(command)}")
    return "\n".join(part for part in (result.stdout, result.stderr) if part)


def mapshaper_command(input_path: Path, output_path: Path, *operations: str) -> str:
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is required to run mapshaper.")
    return run(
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


def add_metadata(
    path: Path,
    release_id: str,
    scope: dict[str, Any],
    tier: str,
    simplification: str,
) -> None:
    topology = read_json(path)
    topology["metadata"] = {
        "purpose": "non-production-geometry-bakeoff",
        "source": "overture-divisions",
        "release": release_id,
        "license": "ODbL-1.0",
        "licenseUrl": "https://opendatacommons.org/licenses/odbl/1-0/",
        "scope": scope["id"],
        "scopeLabel": scope["label"],
        "variantPolicy": "prefer land; fall back to combined land-and-territorial",
        "tier": tier,
        "simplification": simplification,
    }
    if scope["id"] == "japan":
        topology["metadata"]["country"] = "JP"
    path.write_text(
        json.dumps(topology, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )


def sql_strings(values: list[str]) -> str:
    return ", ".join(f"'{value.replace(chr(39), chr(39) * 2)}'" for value in values)


def query_overture(
    source_path: Path,
    release: dict[str, Any],
    scope: dict[str, Any],
) -> dict[str, Any]:
    area_uri = release["collections"]["division_area"]["s3Uri"]
    connection = duckdb.connect()
    connection.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    connection.execute("INSTALL spatial; LOAD spatial;")
    admin_levels = scope["adminLevels"]
    admin_filter = (
        f"AND admin_level IN ({', '.join(str(level) for level in admin_levels)})"
        if admin_levels
        else ""
    )
    selection = f"""
        WITH ranked AS (
          SELECT id, division_id, country, region, names.primary AS name,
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
          WHERE country IN ({sql_strings(scope['alpha2Codes'])})
            AND subtype = 'region'
            {admin_filter}
        )
    """
    stats_cursor = connection.execute(
        selection
        + """
        SELECT count(*) AS feature_count,
               sum(ST_NPoints(geometry)) AS vertex_count,
               sum(octet_length(ST_AsWKB(geometry))) AS wkb_bytes,
               count(DISTINCT country) AS selected_country_count,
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
    country_rows = connection.execute(
        selection
        + """
        SELECT country, count(*) AS feature_count
        FROM ranked
        WHERE geometry_rank = 1
        GROUP BY country
        ORDER BY country
        """
    ).fetchall()
    stats["countryFeatureCounts"] = {
        country: feature_count for country, feature_count in country_rows
    }
    stats["missingCountryCodes"] = sorted(
        set(scope["alpha2Codes"]) - set(stats["countryFeatureCounts"])
    )
    output_sql_path = str(source_path).replace("'", "''").replace("\\", "/")
    connection.execute(
        f"""
        COPY (
          {selection}
          SELECT id, division_id, country, region, name, geometry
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


def validate_source_crosswalk(source_path: Path, scope: dict[str, Any]) -> None:
    identity_path = scope["identityPath"]
    if not identity_path:
        return
    source = read_json(source_path)
    actual = {
        feature.get("properties", {}).get("region")
        for feature in source.get("features", [])
        if feature.get("properties", {}).get("region")
    }
    identity_registry = read_json(identity_path)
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
            f"{scope['label']} geometry crosswalk mismatch; "
            f"missing={missing}, extra={extra}"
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


def render_report(metrics: dict[str, Any], scope: dict[str, Any]) -> str:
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
            "{decoded} | {gzip} | {path:.3f} ms | {unrepaired} |".format(
                label=candidate["label"],
                features=candidate["featureCount"],
                vertices=candidate["renderedCoordinatePositions"],
                ratio=ratio,
                retention=retention_text,
                decoded=format_bytes(candidate["decodedBytes"]),
                gzip=format_bytes(candidate["gzipBytes"]),
                path=candidate["medianPathGenerationMs"],
                unrepaired=(
                    candidate["unrepairedIntersections"]
                    if candidate["label"] != "natural-earth-current"
                    else "—"
                ),
            )
        )

    source = metrics["rawSource"]
    unmapped = scope["unmappedCatalogCodes"]
    unmapped_text = ", ".join(f"`{code}`" for code in unmapped) or "None"
    missing_countries = source["missingCountryCodes"]
    missing_countries_text = (
        ", ".join(f"`{code}`" for code in missing_countries) or "None"
    )
    if scope["id"] == "japan":
        visual_finding = """At the full-country quiz scale, the 1% balanced tier retains the substantially
richer coastline and island chain visible in the 2% detail tier, while cutting
the detail tier's rendered vertices and gzip size almost in half. The 0.5%
compact tier is still much richer than the current map but removes more small
island detail. The balanced tier is therefore the leading candidate for a
runtime experiment, not an approved production replacement. Overture also
retains more remote islands, expanding the fitted extent and making the main
islands slightly smaller; a production trial must assess insets, markers, or
framing so geographic honesty does not reduce playability."""
        count_boundary = "Every candidate must keep 47 separately playable prefectures."
        command = "npm run overture:geometry-bakeoff"
    else:
        visual_finding = f"""This regional view measures aggregate browser and transfer cost while making
coverage differences visible. The Natural Earth panel includes the quiz's
special geographic codes; the Overture panels select `region` records through
{len(scope['alpha2Codes'])} standard country codes. Different feature counts
therefore expose source and jurisdiction-policy differences rather than a
simplification failure. Zoom before judging coastlines: detail that is invisible
at the full-Asia extent can still materially affect country-level play."""
        count_boundary = (
            "Overture tiers must retain every selected Overture region; the Natural "
            "Earth count is allowed to differ and is reported."
        )
        command = "npm run overture:geometry-bakeoff:asia"

    return f"""# {scope['label']} Overture geometry bake-off

This is a non-production experiment generated from pinned Overture Divisions
release `{metrics['releaseId']}`. It compares the current Natural Earth map with
three aggressively simplified versions of one selected Overture geometry per
{scope['unitLabel'].rstrip('s')}. No bake-off geometry is loaded by the quiz.

## Scope and coverage

| Check | Result |
| --- | ---: |
| Quiz catalog country/special codes | {len(scope['alpha3Codes'])} |
| Standard country codes queried from Overture | {len(scope['alpha2Codes'])} |
| Countries returning Overture regions | {source['selected_country_count']} |
| Queried countries returning no Overture regions | {len(missing_countries)} |
| Catalog codes without a standard country mapping | {len(unmapped)} |

Catalog codes not expressible through the standard Overture country filter:
{unmapped_text}. They remain visible in the Natural Earth baseline where the
current source has geometry. Their treatment is a jurisdiction-policy decision,
not something the importer may silently infer.

Standard country codes queried but returning no Overture `region` geometry:
{missing_countries_text}.

## Raw source

| Check | Result |
| --- | ---: |
| Selected Overture {scope['unitLabel']} | {source['feature_count']} |
| Raw coordinate vertices | {source['vertex_count']:,} |
| Raw WKB geometry | {format_bytes(source['wkb_bytes'])} |
| Temporary GeoJSON | {format_bytes(source['geojsonBytes'])} |
| Temporary GeoJSON, gzip | {format_bytes(source['geojsonGzipBytes'])} |
| Smallest selected geometry | {source['minimum_feature_vertices']:,} vertices |
| Largest selected geometry | {source['maximum_feature_vertices']:,} vertices |
| Land-only selections | {source['land_count'] - source['territorial_count']} |
| Combined land/territorial fallbacks | {source['territorial_count']} |

The raw GeoJSON is deliberately temporary and is not committed. Selection
prefers a land-only area and falls back to a combined land-and-territorial area
when the release does not provide a separate land polygon.

## Generated candidates

| Candidate | Features | Rendered vertices | vs current | Raw vertices retained | Decoded file | Gzip | Median Node SVG path build | Unrepaired intersections |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
{chr(10).join(rows)}

These timings are comparative microbenchmarks over 30 warm iterations, not user
latency measurements. Open `benchmarks/geometry-bakeoff/{scope['id']}/index.html`
through Vite for the four-panel visual and browser measurements.

## Visual finding

{visual_finding}

## Initial decision boundary

- Raw Overture is not a runtime candidate.
- {count_boundary}
- Natural Earth remains production geometry until island retention, borders,
  file size, browser rendering, and interaction feedback have been reviewed.
- A selected Overture tier would still be emitted as project-owned TopoJSON;
  the browser would never read GeoParquet or raw source GeoJSON.

## Rebuild

Run `{command}`. The command queries only the configured {scope['label']} region
records from the pinned release, uses a temporary raw file,
and overwrites only the non-production assets in
`benchmarks/geometry-bakeoff/{scope['id']}/assets/` plus this report. Overture's public
release retention is finite, so the checked-in candidates and measurements are
also the retained review artifact; rebuilding later may require an archived
copy of the pinned source release.
"""


def main() -> None:
    args = parse_args()
    scope = load_scope(args.scope)
    release = read_json(RELEASE_PATH)
    if release.get("releaseId") != "2026-08-19.0":
        raise RuntimeError("Geometry bake-off must remain pinned to 2026-08-19.0")
    if not MAPSHAPER.exists():
        raise RuntimeError("Run npm install before building the geometry bake-off")

    output_dir = OUTPUT_ROOT / scope["id"] / "assets"
    report_path = REPORT_ROOT / f"{scope['id']}-geometry-bakeoff.md"
    output_dir.mkdir(parents=True, exist_ok=True)
    processing_warnings: dict[str, int] = {}
    with tempfile.TemporaryDirectory(prefix="subdivision-quiz-overture-") as temp:
        temp_dir = Path(temp)
        source_path = temp_dir / f"overture-{scope['id']}.geojson"
        raw_stats = query_overture(source_path, release, scope)
        validate_source_crosswalk(source_path, scope)

        baseline_path = output_dir / "natural-earth-current.topo.json"
        baseline_filter = (
            "(" + " || ".join(
                f"adm0_a3 == '{code}'" for code in scope["alpha3Codes"]
            ) + ") && name != ''"
        )
        mapshaper_command(
            ROOT / "public/data/admin1.topo.json",
            baseline_path,
            "-filter",
            baseline_filter,
            "-filter-fields",
            "adm0_a3,adm1_code,iso_3166_2,name,admin",
        )
        add_metadata(
            baseline_path,
            release["releaseId"],
            scope,
            "natural-earth-current",
            "existing production simplification",
        )

        generated: list[tuple[str, Path]] = [("natural-earth-current", baseline_path)]
        for tier, percentage in TIERS:
            output_path = output_dir / f"{tier}.topo.json"
            processing_log = mapshaper_command(
                source_path,
                output_path,
                "-filter-fields",
                "id,division_id,country,region,name",
                "-simplify",
                percentage,
                "keep-shapes",
            )
            unrepaired_match = re.search(
                r"(\d+) intersections could not be repaired",
                processing_log,
            )
            processing_warnings[tier] = (
                int(unrepaired_match.group(1)) if unrepaired_match else 0
            )
            add_metadata(output_path, release["releaseId"], scope, tier, percentage)
            generated.append((tier, output_path))

    candidates = measure_assets(generated)
    expected = scope["expectedFeatureCount"]
    if expected and any(candidate["featureCount"] != expected for candidate in candidates):
        raise RuntimeError(
            f"Every {scope['label']} geometry candidate must retain {expected} features"
        )
    if any(
        candidate["featureCount"] != raw_stats["feature_count"]
        for candidate in candidates[1:]
    ):
        raise RuntimeError("Every Overture tier must retain all selected region records")
    baseline_vertices = candidates[0]["renderedCoordinatePositions"]
    for candidate, (_, candidate_path) in zip(candidates, generated, strict=True):
        candidate["file"] = candidate_path.relative_to(ROOT).as_posix()
        candidate["vertexRatioToCurrent"] = round(
            candidate["renderedCoordinatePositions"] / baseline_vertices, 3
        )
        candidate["rawVertexRetention"] = round(
            candidate["renderedCoordinatePositions"] / raw_stats["vertex_count"], 6
        )
        candidate["unrepairedIntersections"] = processing_warnings.get(
            candidate["label"], 0
        )

    metrics = {
        "schemaVersion": "1.0.0",
        "purpose": "non-production-geometry-bakeoff",
        "releaseId": release["releaseId"],
        "license": "ODbL-1.0",
        "scope": scope["id"],
        "scopeLabel": scope["label"],
        "unitLabel": scope["unitLabel"],
        "membership": {
            "catalogAlpha3Codes": scope["alpha3Codes"],
            "overtureAlpha2Codes": scope["alpha2Codes"],
            "unmappedCatalogCodes": scope["unmappedCatalogCodes"],
        },
        "rawSource": raw_stats,
        "candidates": candidates,
    }
    if scope["id"] == "japan":
        metrics["country"] = "JP"
    metrics_path = output_dir / "metrics.json"
    metrics_path.write_text(
        json.dumps(metrics, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    report_path.write_text(render_report(metrics, scope), encoding="utf-8")
    print(
        f"Wrote {scope['label']} geometry bake-off: "
        f"{raw_stats['vertex_count']:,} raw vertices; "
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
