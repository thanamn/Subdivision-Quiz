import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";
import { deriveEntities, type ContinentSnapshot } from "./pipeline/entities";

export const ENTITIES_PATH = "data/canonical/policies/entities.json";
export const CONTINENTS_SNAPSHOT_PATH = "data/canonical/wikipedia/continents.json";
const LEDGER_PATH = "data/canonical/policies/playable-levels.json";

const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const readJson = (root: string, file: string) =>
  JSON.parse(readFileSync(path.join(root, file), "utf8"));

/** Rebuilds the entity table from the retained Wikipedia snapshot. Offline and deterministic. */
export function buildEntitiesDocument(root = defaultRoot) {
  const ledger = readJson(root, LEDGER_PATH) as { countries: Array<{ code: string }> };
  const snapshot = readJson(root, CONTINENTS_SNAPSHOT_PATH) as ContinentSnapshot & {
    retrievedAt: string;
  };
  const countryRegions = readJson(root, "public/data/country-regions.json") as CountryRegionLookup;
  const { entities, unmatched } = deriveEntities(
    ledger.countries.map((country) => country.code),
    snapshot,
    countryRegions,
  );

  return {
    unmatched,
    document: {
      schemaVersion: "1.0.0",
      reason:
        "What each runtime code is (sovereign state, limited-recognition state, territory, other) and which continent it belongs to. Continents come from Wikipedia's continent lists (retained in data/canonical/wikipedia/continents.json); the UN geoscheme fills codes Wikipedia does not list. Regenerate with npm run data:entities.",
      wikipediaRetrievedAt: snapshot.retrievedAt,
      entities,
    },
  };
}

function main() {
  const { document, unmatched } = buildEntitiesDocument();
  if (unmatched.length) {
    throw new Error(
      `Wikipedia entries without a runtime code (map or skip them in pipeline/entities.ts):\n${unmatched.join("\n")}`,
    );
  }
  writeFileSync(path.join(defaultRoot, ENTITIES_PATH), `${JSON.stringify(document, null, 2)}\n`);
  const types = new Map<string, number>();
  for (const entity of document.entities) {
    types.set(entity.entityType, (types.get(entity.entityType) || 0) + 1);
  }
  console.log(`Entities: ${document.entities.length} (${[...types].map(([k, v]) => `${v} ${k}`).join(", ")})`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  main();
}
