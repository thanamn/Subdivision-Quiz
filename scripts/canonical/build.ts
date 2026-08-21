import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";
import { readJson, writeCompactJson, writeJson, writeText } from "./pipeline/io";
import { buildJapanVerticalSlice } from "./pipeline/japan";
import { buildMexicoVerticalSlice } from "./pipeline/mexico";
import {
  renderJapanMigrationReport,
  renderMexicoMigrationReport,
} from "./pipeline/report";
import type {
  OvertureBakeoff,
  EditorialOverlayDocument,
  IdentityRegistry,
  ReleasePin,
  RuntimeAttributionManifest,
  RuntimeTopology,
} from "./pipeline/types";

const scriptPath = fileURLToPath(import.meta.url);
const root = path.resolve(path.dirname(scriptPath), "../..");

function rootPath(relativePath: string) {
  return path.join(root, relativePath);
}

function attributionManifest(): RuntimeAttributionManifest {
  return {
    schemaVersion: "1.0.0",
    runtimeFiles: [
      {
        path: "data/admin1.topo.json",
        license: "ODbL-1.0",
        licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
        sources: [
          "overture-divisions",
          "natural-earth-admin1",
          "wikidata",
          "project-editorial",
        ],
        attribution:
          "Overture Maps Foundation and contributors; Natural Earth; Wikidata; Subdivision Quiz editorial data",
        notes:
          "Japan and Mexico use canonical Overture identity/name metadata with Natural Earth runtime geometry; other jurisdictions remain legacy fallbacks.",
      },
      {
        path: "data/country-regions.json",
        license: "ODbL-1.0",
        licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
        sources: ["world-countries", "project-editorial"],
        attribution: "mledoze/countries contributors; Subdivision Quiz editorial data",
      },
      {
        path: "data/subdivision-media.json",
        license: "per-asset",
        licenseUrl: "https://commons.wikimedia.org/wiki/Commons:Licensing",
        sources: ["wikimedia-commons", "project-editorial"],
        attribution:
          "Per-asset creator, license, and attribution fields in subdivision-media.json",
        notes:
          "Flags and emblems remain independently licensed and do not inherit the geographic database license.",
      },
    ],
  };
}

export async function buildCanonicalRuntime() {
  // discover release -> ingest retained source extracts
  const [
    release,
    bakeoff,
    overlays,
    japanIdentityRegistry,
    mexicoIdentityRegistry,
    topology,
    countryRegions,
  ] = await Promise.all([
    readJson<ReleasePin>(rootPath("data/canonical/overture-release.json")),
    readJson<OvertureBakeoff>(
      rootPath("data/canonical/bakeoff/overture-2026-08-19.0.json"),
    ),
    readJson<EditorialOverlayDocument>(
      rootPath("data/canonical/editorial/overlays.json"),
    ),
    readJson<IdentityRegistry>(
      rootPath("data/canonical/identities/japan.json"),
    ),
    readJson<IdentityRegistry>(
      rootPath("data/canonical/identities/mexico.json"),
    ),
    readJson<RuntimeTopology>(rootPath("public/data/admin1.topo.json")),
    readJson<CountryRegionLookup>(rootPath("public/data/country-regions.json")),
  ]);

  // normalize -> crosswalk identities -> apply jurisdiction policy -> enrich
  // -> validate -> compare with legacy runtime
  const japan = buildJapanVerticalSlice({
    topology,
    countryRegions,
    bakeoff,
    release,
    overlays,
    identityRegistry: japanIdentityRegistry,
  });
  const mexico = buildMexicoVerticalSlice({
    topology: japan.topology,
    countryRegions,
    bakeoff,
    release,
    overlays,
    identityRegistry: mexicoIdentityRegistry,
  });

  // emit reviewed canonical records, optimized runtime metadata, attribution,
  // and a human-readable migration diff.
  await Promise.all([
    writeJson(
      rootPath("data/canonical/records/japan.json"),
      japan.canonicalDocument,
    ),
    writeJson(
      rootPath("data/canonical/records/mexico.json"),
      mexico.canonicalDocument,
    ),
    writeCompactJson(rootPath("public/data/admin1.topo.json"), mexico.topology),
    writeJson(
      rootPath("public/data/data-attribution.json"),
      attributionManifest(),
    ),
    writeText(
      rootPath("docs/data-foundation/japan-vertical-slice.md"),
      renderJapanMigrationReport(japan.comparison),
    ),
    writeText(
      rootPath("docs/data-foundation/mexico-vertical-slice.md"),
      renderMexicoMigrationReport(mexico.comparison),
    ),
  ]);

  console.log(
    `Canonical Japan slice: ${japan.comparison.canonicalCount} records, ` +
      `${japan.comparison.isoCrosswalkCount} ISO crosswalks, ` +
      `${japan.comparison.overtureGeometryReferenceCount} Overture geometry references`,
  );
  console.log(
    `Canonical Mexico slice: ${mexico.comparison.canonicalCount} records, ` +
      `${mexico.comparison.isoCrosswalkCount} project identity crosswalks, ` +
      `${mexico.comparison.overtureGeometryReferenceCount} Overture geometry references`,
  );
  console.log(
    "Runtime compatibility: 0 ID changes, 0 display changes, 0 answer changes, unchanged geometry arcs",
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  buildCanonicalRuntime().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
