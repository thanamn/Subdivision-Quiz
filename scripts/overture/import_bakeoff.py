"""Query a bounded Overture Divisions bake-off from one pinned release.

The checked-in output is a compact review extract. It retains identifiers,
hierarchy, selected names, provenance summaries, geometry fingerprints, and
internal boundaries without downloading the complete Divisions theme.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
import urllib.request
from collections import defaultdict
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
CONFIG_PATH = ROOT / "data/canonical/bakeoff/config.json"
RELEASE_PATH = ROOT / "data/canonical/overture-release.json"
DEFAULT_OUTPUT = ROOT / "data/canonical/bakeoff/overture-2026-08-19.0.json"
COUNTRY_CODE = re.compile(r"^[A-Z]{2}$")


def read_json(path: Path) -> dict[str, Any]:
    return json.loads(path.read_text(encoding="utf-8"))


def json_value(value: Any) -> Any:
    if isinstance(value, (dt.date, dt.datetime)):
        return value.isoformat().replace("+00:00", "Z")
    if isinstance(value, dict):
        return {str(key): json_value(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [json_value(item) for item in value]
    return value


def fetch_json(url: str) -> dict[str, Any]:
    request = urllib.request.Request(
        url,
        headers={"User-Agent": "SubdivisionQuiz-OvertureBakeoff/0.1"},
    )
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def validate_inputs(config: dict[str, Any], release: dict[str, Any]) -> None:
    if config.get("releaseId") != release.get("releaseId"):
        raise ValueError("Bake-off config and release pin do not match")
    for jurisdiction in config.get("jurisdictions", []):
        for code in jurisdiction.get("countryCodes", []):
            if not COUNTRY_CODE.fullmatch(code):
                raise ValueError(f"Invalid Overture country code: {code}")


def sql_strings(values: list[str]) -> str:
    return ", ".join("'" + value.replace("'", "''") + "'" for value in values)


def rows_as_dicts(connection: duckdb.DuckDBPyConnection, query: str) -> list[dict[str, Any]]:
    cursor = connection.execute(query)
    columns = [item[0] for item in cursor.description]
    return [dict(zip(columns, row)) for row in cursor.fetchall()]


def source_summary(sources: Any) -> dict[str, Any]:
    source_rows = [item for item in (sources or []) if isinstance(item, dict)]
    base_sources = [item for item in source_rows if not item.get("property")]
    update_times = [
        json_value(item.get("update_time"))
        for item in source_rows
        if item.get("update_time")
    ]
    osm_relations = sorted(
        {
            match.group(1)
            for item in source_rows
            for match in [re.fullmatch(r"r(\d+)@\d+", str(item.get("record_id", "")))]
            if match
        }
    )

    return {
        "datasets": sorted({str(item.get("dataset")) for item in source_rows if item.get("dataset")}),
        "licenses": sorted({str(item.get("license")) for item in source_rows if item.get("license")}),
        "baseRecordIds": sorted({str(item.get("record_id")) for item in base_sources if item.get("record_id")}),
        "osmRelationIds": osm_relations,
        "latestUpdateTime": max(update_times) if update_times else None,
        "propertyLevelSourceCount": len(source_rows) - len(base_sources),
        "totalSourceCount": len(source_rows),
    }


DEFAULT_NAME_LANGUAGES = ("en", "es", "fr", "ja", "vi", "id")


def compact_names(names: Any, languages: tuple[str, ...] = DEFAULT_NAME_LANGUAGES) -> dict[str, Any]:
    names = names if isinstance(names, dict) else {}
    common = names.get("common") if isinstance(names.get("common"), dict) else {}
    rules = names.get("rules") if isinstance(names.get("rules"), list) else []
    kept_rules = []
    for rule in rules:
        if not isinstance(rule, dict):
            continue
        if (
            rule.get("variant") in {"official", "short"}
            or rule.get("language") in {None, "en"}
        ):
            kept_rules.append(
                {
                    "value": rule.get("value"),
                    "variant": rule.get("variant"),
                    "language": rule.get("language"),
                    "perspectives": json_value(rule.get("perspectives")),
                    "between": json_value(rule.get("between")),
                }
            )

    return {
        "primary": names.get("primary"),
        "common": {
            language: common[language]
            for language in languages
            if common.get(language)
        },
        "rules": kept_rules[:12],
        "ruleCount": len(rules),
        "keptRuleCount": min(len(kept_rules), 12),
    }


def division_candidate(
    row: dict[str, Any], languages: tuple[str, ...] = DEFAULT_NAME_LANGUAGES
) -> dict[str, Any]:
    return {
        "overtureId": row["id"],
        "version": row["version"],
        "names": compact_names(row.get("names"), languages),
        "subtype": row["subtype"],
        "country": row["country"],
        "region": row.get("region"),
        "adminLevel": row.get("admin_level"),
        "class": row.get("class"),
        "localType": json_value(row.get("local_type")),
        "hierarchies": json_value(row.get("hierarchies") or []),
        "parentDivisionId": row.get("parent_division_id"),
        "perspectives": json_value(row.get("perspectives")),
        "wikidata": row.get("wikidata"),
        "bbox": json_value(row.get("bbox")),
        "sourceSummary": source_summary(row.get("sources")),
        "geometryVariants": [],
    }


def geometry_variant(row: dict[str, Any]) -> dict[str, Any]:
    wkb = row.pop("geometry_wkb", None)
    if isinstance(wkb, memoryview):
        wkb = wkb.tobytes()
    geometry_hash = hashlib.sha256(wkb).hexdigest() if isinstance(wkb, bytes) else None

    if row.get("is_land") and row.get("is_territorial"):
        variant = "land-and-territorial"
    elif row.get("is_land"):
        variant = "land"
    else:
        variant = "territorial"

    return {
        "areaId": row["id"],
        "variant": variant,
        "class": row.get("class"),
        "bbox": json_value(row.get("bbox")),
        "geometryType": row.get("geometry_type"),
        "vertexCount": row.get("vertex_count"),
        "geometrySha256": geometry_hash,
        "sourceSummary": source_summary(row.get("sources")),
    }


def boundary_candidate(row: dict[str, Any]) -> dict[str, Any]:
    division_ids = list(row.get("division_ids") or [])
    return {
        "boundaryId": row["id"],
        "divisionIds": division_ids,
        "pairKey": "|".join(sorted(division_ids)),
        "class": row.get("class"),
        "isLand": row.get("is_land"),
        "isTerritorial": row.get("is_territorial"),
        "isDisputed": row.get("is_disputed"),
        "perspectives": json_value(row.get("perspectives")),
        "bbox": json_value(row.get("bbox")),
        "sourceSummary": source_summary(row.get("sources")),
    }


def selected_for_jurisdiction(candidate: dict[str, Any], jurisdiction: dict[str, Any]) -> bool:
    wikidata_ids = set(jurisdiction.get("matchWikidataIds", []))
    if wikidata_ids:
        return candidate.get("wikidata") in wikidata_ids
    return candidate.get("country") in set(jurisdiction["countryCodes"])


def playable_for_jurisdiction(candidate: dict[str, Any], jurisdiction: dict[str, Any]) -> bool:
    if candidate.get("wikidata") in set(jurisdiction.get("excludeWikidataIds", [])):
        return False
    if jurisdiction.get("requireRegionCode") and not candidate.get("region"):
        return False

    pairs = jurisdiction.get("playable")
    if pairs:
        for pair in pairs:
            if candidate.get("subtype") != pair["subtype"]:
                continue
            if candidate.get("adminLevel") != pair["adminLevel"]:
                continue
            region_codes = pair.get("regionCodes")
            if region_codes and candidate.get("region") not in region_codes:
                continue
            return True
        return False

    return (
        candidate.get("subtype") in set(jurisdiction["playableSubtypes"])
        and candidate.get("adminLevel") in set(jurisdiction["adminLevels"])
    )


def level_summary(candidates: list[dict[str, Any]]) -> list[dict[str, Any]]:
    counts: dict[tuple[str, str, Any], int] = defaultdict(int)
    for candidate in candidates:
        counts[(candidate["country"], candidate["subtype"], candidate["adminLevel"])] += 1

    return [
        {
            "country": country,
            "subtype": subtype,
            "adminLevel": admin_level,
            "count": count,
        }
        for (country, subtype, admin_level), count in sorted(
            counts.items(),
            key=lambda item: (item[0][0], item[0][1], item[0][2] if item[0][2] is not None else -1),
        )
    ]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", type=Path, default=DEFAULT_OUTPUT)
    parser.add_argument("--config", type=Path, default=CONFIG_PATH)
    parser.add_argument("--release", type=Path, default=RELEASE_PATH)
    parser.add_argument(
        "--only",
        help="Comma-separated jurisdiction ids. Only these are queried; the rest of an "
        "existing output for the same release is kept, so a new batch of countries does "
        "not re-query (or change) the ones already retained.",
    )
    args = parser.parse_args()

    config = read_json(args.config)
    release = read_json(args.release)
    validate_inputs(config, release)
    only = set(args.only.split(",")) if args.only else None
    if only:
        known = {item["id"] for item in config["jurisdictions"]}
        if only - known:
            raise RuntimeError(f"Unknown jurisdictions: {sorted(only - known)}")
        config = {
            **config,
            "jurisdictions": [item for item in config["jurisdictions"] if item["id"] in only],
        }

    stac = fetch_json(release["stacCatalogUrl"])
    if stac.get("id") != release["releaseId"]:
        raise RuntimeError(
            f"Pinned STAC release mismatch: expected {release['releaseId']}, got {stac.get('id')}"
        )

    country_codes = sorted(
        {
            code
            for jurisdiction in config["jurisdictions"]
            for code in jurisdiction["countryCodes"]
        }
    )
    subtypes = list(config["querySubtypes"])
    country_filter = sql_strings(country_codes)
    subtype_filter = sql_strings(subtypes)
    division_uri = release["collections"]["division"]["s3Uri"]
    area_uri = release["collections"]["division_area"]["s3Uri"]
    boundary_uri = release["collections"]["division_boundary"]["s3Uri"]

    connection = duckdb.connect()
    connection.execute("INSTALL httpfs; LOAD httpfs; SET s3_region='us-west-2';")
    connection.execute("INSTALL spatial; LOAD spatial;")

    division_rows = rows_as_dicts(
        connection,
        f"""
        SELECT id, version, names, subtype, country, region, admin_level, class,
               local_type, hierarchies, parent_division_id, perspectives,
               wikidata, sources, bbox
        FROM read_parquet('{division_uri}', hive_partitioning=1)
        WHERE country IN ({country_filter})
          AND subtype IN ({subtype_filter})
        ORDER BY country, subtype, id
        """,
    )
    languages = tuple(config.get("nameLanguages") or DEFAULT_NAME_LANGUAGES)
    candidates = [division_candidate(row, languages) for row in division_rows]

    retained_ids = {
        candidate["overtureId"]
        for jurisdiction in config["jurisdictions"]
        for candidate in candidates
        if selected_for_jurisdiction(candidate, jurisdiction)
        and (
            playable_for_jurisdiction(candidate, jurisdiction)
            or candidate["subtype"] in {"country", "dependency"}
        )
    }

    area_rows = rows_as_dicts(
        connection,
        f"""
        SELECT id, division_id, class, is_land, is_territorial, bbox, sources,
               ST_GeometryType(geometry) AS geometry_type,
               ST_NPoints(geometry) AS vertex_count,
               ST_AsWKB(geometry) AS geometry_wkb
        FROM read_parquet('{area_uri}', hive_partitioning=1)
        WHERE country IN ({country_filter})
          AND subtype IN ({subtype_filter})
          AND division_id IN ({sql_strings(sorted(retained_ids))})
        ORDER BY country, subtype, division_id, id
        """,
    )
    areas_by_division: dict[str, list[dict[str, Any]]] = defaultdict(list)
    for row in area_rows:
        if row["division_id"] in retained_ids:
            areas_by_division[row["division_id"]].append(geometry_variant(row))

    for candidate in candidates:
        candidate["geometryVariants"] = areas_by_division.get(candidate["overtureId"], [])

    boundary_rows = rows_as_dicts(
        connection,
        f"""
        SELECT id, division_ids, country, class, is_land, is_territorial,
               is_disputed, perspectives, bbox, sources
        FROM read_parquet('{boundary_uri}', hive_partitioning=1)
        WHERE country IN ({country_filter})
          AND subtype = 'region'
        ORDER BY country, id
        """,
    )

    jurisdictions = []
    for jurisdiction in config["jurisdictions"]:
        all_selected = [
            candidate
            for candidate in candidates
            if selected_for_jurisdiction(candidate, jurisdiction)
        ]
        retained = [
            candidate
            for candidate in all_selected
            if playable_for_jurisdiction(candidate, jurisdiction)
            or candidate["subtype"] in {"country", "dependency"}
        ]
        jurisdiction_ids = {candidate["overtureId"] for candidate in all_selected}
        boundaries = [
            boundary_candidate(row)
            for row in boundary_rows
            if set(row.get("division_ids") or []).issubset(jurisdiction_ids)
        ]
        jurisdictions.append(
            {
                "id": jurisdiction["id"],
                "label": jurisdiction["label"],
                "selection": {
                    "countryCodes": jurisdiction["countryCodes"],
                    "matchWikidataIds": jurisdiction.get("matchWikidataIds", []),
                    "legacyCountryCodes": jurisdiction.get("legacyCountryCodes", []),
                    "playableSubtypes": jurisdiction["playableSubtypes"],
                    "adminLevels": jurisdiction["adminLevels"],
                    "playable": jurisdiction.get("playable", []),
                    "requireRegionCode": bool(jurisdiction.get("requireRegionCode")),
                    "excludeWikidataIds": jurisdiction.get("excludeWikidataIds", []),
                },
                "focus": jurisdiction["focus"],
                "levelSummary": level_summary(all_selected),
                "divisions": retained,
                "boundarySummary": {
                    "count": len(boundaries),
                    "disputedCount": sum(1 for boundary in boundaries if boundary["isDisputed"]),
                    "perspectiveCount": sum(1 for boundary in boundaries if boundary["perspectives"] is not None),
                    "samplePairs": [
                        {
                            "boundaryId": boundary["boundaryId"],
                            "divisionIds": boundary["divisionIds"],
                            "pairKey": boundary["pairKey"],
                        }
                        for boundary in boundaries[:12]
                    ],
                },
            }
        )

    output = {
        "schemaVersion": "1.0.0",
        "source": {
            "name": "Overture Maps Divisions",
            "releaseId": release["releaseId"],
            "calendarSchemaVersion": release["schema"]["calendarVersion"],
            "stacSchemaVersion": stac.get("schema:version"),
            "queriedAt": dt.date.today().isoformat(),
            "duckdbVersion": duckdb.__version__,
            "license": "ODbL-1.0",
            "stacUrl": release["stacCatalogUrl"],
        },
        "query": {
            "countryCodes": country_codes,
            "subtypes": subtypes,
            "featureTypes": ["division", "division_area", "division_boundary"],
            "geometryHandling": "WKB was streamed only for selected country/subtype rows and retained as fingerprints, not raw geometry.",
            "limitations": [
                "The checked-in extract keeps selected common names and name rules, not every translated name.",
                "Country/subtype filtering is a source bake-off and is not the final jurisdiction policy.",
                "Absence of perspective metadata is not interpreted as absence of a dispute.",
            ],
        },
        "jurisdictions": jurisdictions,
    }

    if only and args.output.exists():
        previous = read_json(args.output)
        if previous["source"]["releaseId"] != release["releaseId"]:
            raise RuntimeError("The existing extract is from a different release; run without --only.")
        kept = [item for item in previous["jurisdictions"] if item["id"] not in only]
        # previous jurisdictions first, the new batch after, so the order stays stable
        output["jurisdictions"] = kept + output["jurisdictions"]
        output["query"]["countryCodes"] = sorted(
            set(previous["query"]["countryCodes"]) | set(output["query"]["countryCodes"])
        )
        output["source"]["queriedAt"] = previous["source"]["queriedAt"]

    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    try:
        display_path = args.output.resolve().relative_to(ROOT)
    except ValueError:
        display_path = args.output
    print(
        f"Wrote {display_path} with "
        f"{sum(len(item['divisions']) for item in jurisdictions)} jurisdiction candidates"
    )


if __name__ == "__main__":
    try:
        main()
    except Exception as error:  # pragma: no cover - CLI diagnostics
        print(f"Overture bake-off failed: {error}", file=sys.stderr)
        raise
