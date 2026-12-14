import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/**
 * Builds the runtime chunks for alternate administrative levels from the
 * retained Overture extract and geometry. The default level stays in the world
 * topology; every other level becomes a separately loaded chunk plus an entry in
 * public/data/country-levels.json.
 */
const root = process.cwd();
const policy = readJson("data/canonical/policies/level-chunks.json");
const extract = readJson("data/canonical/extracts/overture-2026-10-21.0.json");
const release = readJson("data/canonical/releases/2026-10-21.0.json");
const countryRegions = readJson("public/data/country-regions.json");
const output = {};

mkdirSync(path.join(root, "public/data/levels"), { recursive: true });

for (const country of policy.countries) {
  const jurisdiction = extract.jurisdictions.find((item) => item.id === country.jurisdictionId);
  if (!jurisdiction) {
    throw new Error(`${country.code}: jurisdiction ${country.jurisdictionId} is not in the retained extract`);
  }

  const geometryPath = `data/canonical/geometry/${country.code}.overture-detail.topo.json`;
  const topology = readJson(geometryPath);
  const objectName = Object.keys(topology.objects)[0];
  const topologyObject = topology.objects[objectName];
  const geometries = topologyObject.geometries || [];
  const levels = [];

  for (const level of country.levels) {
    const divisions = jurisdiction.divisions.filter(
      (division) => division.subtype === level.subtype && division.adminLevel === level.adminLevel,
    );
    if (!divisions.length) {
      throw new Error(`${country.code}/${level.id}: no divisions in the retained extract`);
    }

    if (level.id === country.defaultLevelId) {
      levels.push({
        id: level.id,
        label: level.label,
        unitLabel: level.unitLabel,
        count: divisions.length,
        default: true,
      });
      continue;
    }

    const byDivisionId = new Map(divisions.map((division) => [division.overtureId, division]));
    const chunkGeometries = geometries.filter((geometry) =>
      byDivisionId.has(geometry.properties?.division_id),
    );
    if (chunkGeometries.length !== divisions.length) {
      throw new Error(
        `${country.code}/${level.id}: ${chunkGeometries.length} geometries for ${divisions.length} divisions`,
      );
    }

    const enriched = chunkGeometries.map((geometry) => {
      const division = byDivisionId.get(geometry.properties.division_id);
      const common = division.names?.common || {};
      const name = division.names?.primary || common.en || division.overtureId;
      const nameEn = common.en || name;
      const type = division.localType?.en || level.unitLabel;
      const identityKey = (division.wikidata || division.overtureId).toLowerCase();
      const projectId = `sq-subdivision-${country.iso2.toLowerCase()}-${level.id}-${identityKey}`;
      const properties = {
        adm1_code: projectId,
        adm0_a3: country.code,
        iso_a2: country.iso2,
        admin: country.name,
        geonunit: country.name,
        name,
        name_en: nameEn,
        name_alt: "",
        name_local: name,
        gn_name: name,
        type,
        type_en: type,
        region: "",
        subregion: "",
        wikidataid: division.wikidata || "",
        overture_id: division.overtureId,
        canonical_id: projectId,
        canonical_source_release: release.releaseId,
        canonical_wikidata_id: division.wikidata || "",
        longitude:
          division.bbox?.xmin !== undefined && division.bbox?.xmax !== undefined
            ? (division.bbox.xmin + division.bbox.xmax) / 2
            : undefined,
        latitude:
          division.bbox?.ymin !== undefined && division.bbox?.ymax !== undefined
            ? (division.bbox.ymin + division.bbox.ymax) / 2
            : undefined,
      };

      for (const language of countryRegions[country.code]?.languageCodes || []) {
        if (common[language]) {
          properties[`name_${language}`] = common[language];
        }
      }

      return { ...geometry, properties };
    });

    const chunk = {
      ...topology,
      objects: {
        [objectName]: {
          ...topologyObject,
          geometries: enriched,
        },
      },
      metadata: {
        purpose: "runtime-level-chunk",
        country: country.code,
        level: level.id,
        source: "overture",
        release: release.releaseId,
        license: "ODbL-1.0",
        featureCount: enriched.length,
        label: level.label,
        unitLabel: level.unitLabel,
      },
    };

    const relativeChunk = `levels/${country.code}.${level.id}.topo.json`;
    writeFileSync(
      path.join(root, "public/data", relativeChunk),
      `${JSON.stringify(chunk)}\n`,
    );
    levels.push({
      id: level.id,
      label: level.label,
      unitLabel: level.unitLabel,
      count: divisions.length,
      chunk: relativeChunk,
    });
    console.log(`${country.code}/${level.id}: ${enriched.length} features -> ${relativeChunk}`);
  }

  output[country.code] = {
    defaultLevelId: country.defaultLevelId,
    levels,
  };
}

writeFileSync(
  path.join(root, "public/data/country-levels.json"),
  `${JSON.stringify(output, null, 2)}\n`,
);
console.log(`wrote country-levels.json for ${Object.keys(output).length} countries`);

function readJson(relativePath) {
  return JSON.parse(readFileSync(path.join(root, relativePath), "utf8"));
}
