import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildNameIndex } from "../../src/geo/nameIndex";
import { normalizeGuess } from "../../src/geo/normalization";
import { loadAdmin1Topology } from "../../src/geo/topology";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";
import { readJson, writeJson } from "./pipeline/io";
import type { RuntimeTopology } from "./pipeline/types";

/**
 * Retains the Natural Earth identities and accepted answers of a country before
 * its rows are replaced, so rebuilding never depends on the rows being replaced:
 *
 *   data/canonical/legacy/<ISO3>.natural-earth.json
 *
 * The replacement geometry is produced separately from a pinned Overture
 * release by scripts/overture/extract_replacement_geometry.py.
 *
 *   npx tsx scripts/canonical/snapshot.ts --country LVA
 */

const scriptPath = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(scriptPath), "../..");

function argument(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  const value = index >= 0 ? process.argv[index + 1] : undefined;
  if (!value) {
    throw new Error(`Missing --${name}`);
  }
  return value;
}

async function main() {
  const countryCode = argument("country");
  const topology = await readJson<RuntimeTopology>(
    path.join(root, "public/data/admin1.topo.json"),
  );
  const countryRegions = await readJson<CountryRegionLookup>(
    path.join(root, "public/data/country-regions.json"),
  );
  const features = loadAdmin1Topology(topology, countryRegions).filter(
    (feature) => feature.properties.countryCode === countryCode,
  );
  if (!features.length || features.some((feature) => feature.properties.canonicalId)) {
    throw new Error(
      `${countryCode} must still hold the original Natural Earth rows to snapshot them.`,
    );
  }

  const rawByCode = new Map(
    Object.values(topology.objects)
      .flatMap((object) => object.geometries || [])
      .filter((geometry) => geometry.properties?.adm0_a3 === countryCode)
      .map((geometry) => [geometry.properties?.adm1_code, geometry.properties]),
  );
  const legacy = features.map((feature) => {
    const accepted = new Set(buildNameIndex([feature]).keys());
    return {
      adm1Code: feature.properties.adm1Code,
      displayName: feature.properties.name,
      acceptedAnswers: feature.properties.aliases.filter((alias) =>
        accepted.has(normalizeGuess(alias)),
      ),
      properties: rawByCode.get(feature.properties.adm1Code),
    };
  });
  await writeJson(path.join(root, `data/canonical/legacy/${countryCode}.natural-earth.json`), {
    schemaVersion: "1.0.0",
    sourceId: "natural-earth-admin1",
    release: "5.1.1",
    countryCode,
    note: "Retained so the replaced Natural Earth rows stay available as legacy evidence and as the source of runtime IDs and previously accepted answers.",
    features: legacy.sort((left, right) => left.adm1Code.localeCompare(right.adm1Code)),
  });

  console.log(`${countryCode}: ${legacy.length} legacy rows retained`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
