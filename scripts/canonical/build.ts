import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";
import { readJson, writeCompactJson, writeJson, writeText } from "./pipeline/io";
import { buildJapanVerticalSlice } from "./pipeline/japan";
import { buildMexicoVerticalSlice } from "./pipeline/mexico";
import type { TopologyLike } from "./pipeline/geometry";
import {
  buildReplacementSlice,
  type LegacySnapshot,
  type Supplement,
} from "./pipeline/replacement";
import { buildDetailChunk, detailChunkPath } from "./pipeline/chunks";
import {
  applyCountryOutlines,
  COUNTRY_OUTLINES_PATH,
  type CountryOutlineEntry,
  type CountryOutlineManifest,
  type GeoJsonGeometry,
} from "./pipeline/countryOutlines";
import { applyRegionOverrides, overridesForCountry } from "./pipeline/regions";
import { REPLACEMENT_JOBS } from "./pipeline/replacements";
import {
  renderReplacementReport,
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

function attributionManifest(
  outlines: CountryOutlineEntry[] = [],
): RuntimeAttributionManifest {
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
          "Japan and Mexico use canonical Overture identity/name metadata with Natural Earth runtime geometry; Indonesia, Kazakhstan, Nepal, Myanmar, Latvia, Norway, the Philippines and North Macedonia use Overture 2026-10-21.0 balanced land geometry with canonical identity and names; other jurisdictions remain legacy fallbacks. Country detail chunks under data/detail share these sources; Natural Earth fallback chunks are public domain.",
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
      ...outlines.map((outline) => ({
        path: `data/${detailChunkPath(outline.countryCode)}`,
        license: outline.license,
        licenseUrl: outline.licenseUrl,
        sources: ["geoboundaries"],
        attribution: `${outline.source}; Subdivision Quiz editorial data`,
        notes: `${outline.note || ""} Retained ${outline.retrieved}.`.trim(),
      })),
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
  // Replacement slices swap stale Natural Earth rows for current units, so they
  // run first and the equivalence-gated Japan and Mexico slices then build on
  // the resulting topology.
  let replacedTopology = topology;
  const retained = new Map<string, Promise<unknown>>();
  const readOnce = <T>(relativePath: string) => {
    if (!retained.has(relativePath)) {
      retained.set(relativePath, readJson<T>(rootPath(relativePath)));
    }
    return retained.get(relativePath) as Promise<T>;
  };
  // Natural Earth fallback chunks are written by `npm run data:detail` after
  // this build. Keep their registrations when this build runs on its own.
  const preservedDetailChunks =
    topology.metadata &&
    typeof topology.metadata === "object" &&
    topology.metadata.detailChunks &&
    typeof topology.metadata.detailChunks === "object"
      ? (topology.metadata.detailChunks as Record<string, string>)
      : {};
  const detailChunks: Array<{ adm0: string; topology: RuntimeTopology }> = [];
  const replacements: Array<{
    job: (typeof REPLACEMENT_JOBS)[number];
    slice: Pick<ReturnType<typeof buildReplacementSlice>, "canonicalDocument" | "comparison">;
  }> = [];
  for (const job of REPLACEMENT_JOBS) {
    const [
      jobRelease,
      jobExtract,
      identityRegistry,
      geometrySnapshot,
      worldGeometrySnapshot,
      legacySnapshot,
      supplement,
    ] = await Promise.all([
      readOnce<ReleasePin>(job.releasePath),
      readOnce<OvertureBakeoff>(job.extractPath),
      readJson<IdentityRegistry>(rootPath(job.identityPath)),
      readJson<TopologyLike>(rootPath(job.geometryPath)),
      job.worldGeometryPath === job.geometryPath
        ? Promise.resolve(undefined)
        : readJson<TopologyLike>(rootPath(job.worldGeometryPath)),
      readJson<LegacySnapshot>(rootPath(job.legacyPath)),
      job.supplementPath
        ? readJson<Supplement>(rootPath(job.supplementPath))
        : Promise.resolve(undefined),
    ]);
    const sliceInput = {
      config: job.config,
      topology: replacedTopology,
      countryRegions,
      bakeoff: jobExtract,
      release: jobRelease,
      identityRegistry,
      legacySnapshot,
      supplement,
    };
    // The records and the country's own chunk use the detail geometry; the world
    // topology gets the coarser tier, since a country is small there.
    const slice = buildReplacementSlice({ ...sliceInput, geometrySnapshot });
    replacedTopology = worldGeometrySnapshot
      ? buildReplacementSlice({ ...sliceInput, geometrySnapshot: worldGeometrySnapshot }).topology
      : slice.topology;
    detailChunks.push({
      adm0: job.config.legacyCountryCode,
      topology: buildDetailChunk({
        geometryPolicy: job.config.geometryPolicy,
        items: slice.items,
        legacyCountryCode: job.config.legacyCountryCode,
        releaseId: jobRelease.releaseId,
        source: geometrySnapshot,
      }),
    });
    // keep only what is written later; each slice also holds a full copy of the world topology
    replacements.push({
      job,
      slice: { canonicalDocument: slice.canonicalDocument, comparison: slice.comparison },
    });
  }
  const japan = buildJapanVerticalSlice({
    topology: replacedTopology,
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

  // A few countries have no Overture slice and a Natural Earth shape that is
  // empty or degenerates to a triangle on the world grid. A retained ADM0
  // outline replaces it in both the world map and the country's detail chunk.
  const outlineManifest = await readJson<CountryOutlineManifest>(
    rootPath(COUNTRY_OUTLINES_PATH),
  );
  const outlineGeometries = new Map<string, GeoJsonGeometry>();
  await Promise.all(
    outlineManifest.outlines.map(async (entry) => {
      const payload = await readJson<{
        features?: Array<{ geometry?: GeoJsonGeometry }>;
      }>(rootPath(entry.path));
      const geometry = payload.features?.[0]?.geometry;
      if (!geometry) {
        throw new Error(`${entry.countryCode}: ${entry.path} has no feature geometry.`);
      }
      outlineGeometries.set(entry.countryCode, geometry);
    }),
  );
  const outlined = applyCountryOutlines({
    topology: mexico.topology,
    entries: outlineManifest.outlines,
    geometries: outlineGeometries,
  });
  mexico.topology = outlined.topology;
  detailChunks.push(...outlined.chunks);

  // per-subdivision region overrides go last so no earlier slice can undo them.
  const regions = applyRegionOverrides(mexico.topology as TopologyLike);
  for (const chunk of detailChunks) {
    applyRegionOverrides(
      chunk.topology as unknown as TopologyLike,
      overridesForCountry(chunk.adm0),
    );
  }
  mexico.topology.metadata = {
    ...(mexico.topology.metadata || {}),
    detailChunks: Object.fromEntries(
      Object.entries({
        ...preservedDetailChunks,
        ...Object.fromEntries(
          detailChunks.map((chunk) => [chunk.adm0, detailChunkPath(chunk.adm0)]),
        ),
      }).sort(([a], [b]) => a.localeCompare(b)),
    ),
  };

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
    ...replacements.flatMap(({ job, slice }) => [
      writeJson(rootPath(job.recordsPath), slice.canonicalDocument),
      writeText(rootPath(job.reportPath), renderReplacementReport(slice.comparison)),
    ]),
    writeCompactJson(rootPath("public/data/admin1.topo.json"), mexico.topology),
    ...detailChunks.map((chunk) =>
      writeCompactJson(rootPath(`public/data/${detailChunkPath(chunk.adm0)}`), chunk.topology),
    ),
    writeJson(
      rootPath("public/data/data-attribution.json"),
      attributionManifest(outlineManifest.outlines),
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
  console.log(`Region overrides applied to ${regions.applied} subdivisions`);
  for (const { slice } of replacements) {
    const { comparison } = slice;
    console.log(
      `Canonical ${comparison.countryLabel} replacement: ${comparison.canonicalCount} ${comparison.unitLabel} ` +
        `(${comparison.preservedRuntimeIds} legacy runtime IDs kept, ` +
        `${comparison.newUnits.length} new, ${comparison.retiredLegacy.length} legacy retired)`,
    );
  }
  console.log(
    "Japan and Mexico compatibility: 0 ID changes, 0 display changes, 0 answer changes, unchanged geometry arcs",
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  buildCanonicalRuntime().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}
