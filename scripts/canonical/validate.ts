import Ajv2020, { type ErrorObject } from "ajv/dist/2020.js";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadAdmin1Topology } from "../../src/geo/topology";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";
import {
  validateTypedNames,
  type TypedNameCandidate,
} from "../../src/domain/canonical";
import {
  REPLACEMENT_CONFIG_PATH,
  REPLACEMENT_EXTRACT_PATH,
  REPLACEMENT_JOBS,
  REPLACEMENT_POLICY_PATH,
  REPLACEMENT_RELEASE_PATH,
  type ReplacementJob,
} from "./pipeline/replacements";
import { buildEntitiesDocument, CONTINENTS_SNAPSHOT_PATH, ENTITIES_PATH } from "./entities";
import { COUNTRY_OUTLINES_PATH } from "./pipeline/countryOutlines";
import { REGION_POLICY_PATH } from "./pipeline/regions";
import { validateAdministrativeSystems } from "./administrativeSystems";

const PLAYABLE_LEVELS_PATH = "data/canonical/policies/playable-levels.json";

type ValidationIssue = {
  file: string;
  message: string;
};

type ValidationResult = {
  documentCount: number;
  recordCount: number;
  decisionCount: number;
  policyCount: number;
  mediaCount: number;
  sourceCount: number;
  bakeoffJurisdictionCount: number;
  bakeoffDivisionCount: number;
  outlineCount: number;
  administrativeCountryCount: number;
  administrativeSystemCount: number;
  administrativeLevelCount: number;
  administrativeSourceCount: number;
  issues: ValidationIssue[];
};

type JsonRecord = Record<string, unknown>;

const scriptPath = fileURLToPath(import.meta.url);
const defaultRoot = path.resolve(path.dirname(scriptPath), "../..");
const schemaId = "https://subdivisionquiz.dev/schema/foundation.schema.json";

const documents = [
  {
    file: "data/canonical/overture-release.json",
    definition: "releasePin",
  },
  {
    file: "data/canonical/sources.json",
    definition: "sourceLedgerDocument",
  },
  {
    file: "data/canonical/policies/jurisdictions.json",
    definition: "jurisdictionPolicyDocument",
  },
  {
    file: "data/canonical/editorial/overlays.json",
    definition: "editorialOverlayDocument",
  },
  {
    file: "data/canonical/media.json",
    definition: "mediaDocument",
  },
  {
    file: "data/canonical/examples/mexico-city.json",
    definition: "canonicalRecordDocument",
  },
  {
    file: "data/canonical/records/japan.json",
    definition: "canonicalRecordDocument",
  },
  {
    file: "data/canonical/identities/japan.json",
    definition: "identityRegistryDocument",
  },
  {
    file: "data/canonical/records/mexico.json",
    definition: "canonicalRecordDocument",
  },
  {
    file: "data/canonical/identities/mexico.json",
    definition: "identityRegistryDocument",
  },
  {
    file: "data/canonical/bakeoff/config.json",
    definition: "bakeoffConfigDocument",
  },
  {
    file: "data/canonical/bakeoff/overture-2026-08-19.0.json",
    definition: "overtureBakeoffDocument",
  },
  {
    file: "public/data/data-attribution.json",
    definition: "attributionManifestDocument",
  },
  { file: REPLACEMENT_POLICY_PATH, definition: "replacementPolicyDocument" },
  { file: REGION_POLICY_PATH, definition: "regionPolicyDocument" },
  { file: PLAYABLE_LEVELS_PATH, definition: "playableLevelsDocument" },
  { file: ENTITIES_PATH, definition: "entitiesDocument" },
  { file: CONTINENTS_SNAPSHOT_PATH, definition: "continentSnapshotDocument" },
  { file: REPLACEMENT_RELEASE_PATH, definition: "releasePin" },
  { file: REPLACEMENT_CONFIG_PATH, definition: "bakeoffConfigDocument" },
  { file: REPLACEMENT_EXTRACT_PATH, definition: "overtureBakeoffDocument" },
  ...REPLACEMENT_JOBS.flatMap((job) => [
    { file: job.recordsPath, definition: "canonicalRecordDocument" },
    { file: job.identityPath, definition: "identityRegistryDocument" },
  ]),
] satisfies Array<{ file: string; definition: string }>;

function readJson(filePath: string) {
  return JSON.parse(readFileSync(filePath, "utf8")) as JsonRecord;
}

// The runtime topology is read once per country check; with hundreds of countries that
// dominated the run. Validation only reads it, so one parsed copy is shared.
const topologyCache = new Map<string, JsonRecord>();
function readTopology(filePath: string) {
  let value = topologyCache.get(filePath);
  if (!value) {
    value = readJson(filePath);
    topologyCache.set(filePath, value);
  }
  return value;
}

function ajvMessage(error: ErrorObject) {
  const location = error.instancePath || "/";
  return `${location} ${error.message || "is invalid"}`;
}

function uniqueIds(
  file: string,
  label: string,
  items: unknown,
  issues: ValidationIssue[],
) {
  if (!Array.isArray(items)) {
    return;
  }

  const seen = new Set<string>();
  for (const item of items) {
    const id =
      item && typeof item === "object" && "id" in item
        ? String((item as { id?: unknown }).id || "")
        : "";

    if (!id) {
      continue;
    }
    if (seen.has(id)) {
      issues.push({ file, message: `Duplicate ${label} ID: ${id}` });
    }
    seen.add(id);
  }
}

/**
 * The ledger has to describe exactly the lists the app serves: every country
 * once, with the count it is expected to have. A list that grows or shrinks
 * without a ledger update fails here instead of drifting silently.
 */
export function validatePlayableLevels(
  root: string,
  document: JsonRecord | undefined,
  issues: ValidationIssue[],
) {
  if (!document) {
    return;
  }
  const entries = Array.isArray(document.countries) ? (document.countries as JsonRecord[]) : [];
  uniqueFieldValues(PLAYABLE_LEVELS_PATH, "playable-level country", entries, "code", issues);

  const features = loadAdmin1Topology(
    readJson(path.join(root, "public/data/admin1.topo.json")),
    readJson(path.join(root, "public/data/country-regions.json")) as unknown as CountryRegionLookup,
  );
  const actual = new Map<string, number>();
  for (const feature of features) {
    const code = feature.properties.countryCode;
    actual.set(code, (actual.get(code) || 0) + 1);
  }

  const listed = new Set<string>();
  for (const entry of entries) {
    const code = String(entry.code);
    listed.add(code);
    const count = actual.get(code);
    if (count === undefined) {
      issues.push({ file: PLAYABLE_LEVELS_PATH, message: `${code} is in the ledger but the app has no list for it.` });
    } else if (count !== entry.expectedCount) {
      issues.push({
        file: PLAYABLE_LEVELS_PATH,
        message: `${code} (${entry.name}) has ${count} subdivisions but the ledger expects ${entry.expectedCount}. Update the ledger with the reason, or fix the data.`,
      });
    }
    if (entry.status === "documented-exception" && !entry.officialLevel) {
      issues.push({ file: PLAYABLE_LEVELS_PATH, message: `${code} is a documented exception but names no officialLevel.` });
    }
    if (entry.status === "pending-finer-level" && !entry.officialLevel) {
      issues.push({ file: PLAYABLE_LEVELS_PATH, message: `${code} is a finer-level list but names no officialLevel.` });
    }
  }
  for (const code of actual.keys()) {
    if (!listed.has(code)) {
      issues.push({ file: PLAYABLE_LEVELS_PATH, message: `${code} has a list in the app but no ledger entry.` });
    }
  }
}

/**
 * The entity table is derived from the retained Wikipedia snapshot, so it must
 * equal a fresh derivation. Editing it by hand, or changing the snapshot or the
 * mapping without regenerating, fails here.
 */
export function validateEntities(
  root: string,
  document: JsonRecord | undefined,
  issues: ValidationIssue[],
) {
  if (!document) {
    return;
  }
  const { document: derived, unmatched } = buildEntitiesDocument(root);
  for (const entry of unmatched) {
    issues.push({ file: ENTITIES_PATH, message: `Wikipedia entry has no runtime code: ${entry}.` });
  }
  if (JSON.stringify(derived) !== JSON.stringify(document)) {
    const stored = new Map(
      ((document.entities || []) as JsonRecord[]).map((entity) => [String(entity.code), JSON.stringify(entity)]),
    );
    const stale = derived.entities
      .filter((entity) => stored.get(entity.code) !== JSON.stringify(entity))
      .map((entity) => entity.code);
    issues.push({
      file: ENTITIES_PATH,
      message: `Entity table is out of date with the Wikipedia snapshot${stale.length ? ` (${stale.slice(0, 8).join(", ")})` : ""}. Run npm run data:entities.`,
    });
  }
}

function validateRegionSemantics(root: string, document: JsonRecord | undefined, issues: ValidationIssue[]) {
  if (!document) {
    return;
  }
  const definitions = Array.isArray(document.definitions) ? (document.definitions as JsonRecord[]) : [];
  const overrides = Array.isArray(document.overrides) ? (document.overrides as JsonRecord[]) : [];
  const collections = Array.isArray(document.collections) ? (document.collections as JsonRecord[]) : [];

  uniqueFieldValues(REGION_POLICY_PATH, "region name", definitions, "name", issues);
  uniqueFieldValues(REGION_POLICY_PATH, "region override", overrides, "id", issues);
  uniqueFieldValues(REGION_POLICY_PATH, "collection id", collections, "id", issues);
  uniqueFieldValues(REGION_POLICY_PATH, "collection name", collections, "name", issues);

  // an override has to land in a region the quiz actually offers
  const regions = new Set<string>();
  const subregions = new Set<string>();
  for (const definition of definitions) {
    const match = (definition.match || {}) as JsonRecord;
    if (typeof match.region === "string") {
      regions.add(match.region);
    }
    if (Array.isArray(match.regions)) {
      for (const region of match.regions) {
        if (!definitions.some((other) => (other.match as JsonRecord | undefined)?.region === region)) {
          issues.push({ file: REGION_POLICY_PATH, message: `${definition.name} lists unknown region ${region}.` });
        }
      }
    }
    if (typeof match.subregion === "string") {
      subregions.add(match.subregion);
    }
  }
  // UN subregions the country data already uses are valid override targets too
  const lookup = readJson(path.join(root, "public/data/country-regions.json")) as Record<string, JsonRecord>;
  for (const info of Object.values(lookup)) {
    if (typeof info.subregion === "string") {
      subregions.add(info.subregion);
    }
  }
  const claimed = new Map<string, string>();
  for (const override of overrides) {
    const id = String(override.id);
    if (!regions.has(String(override.region))) {
      issues.push({ file: REGION_POLICY_PATH, message: `Override ${id} uses unknown region ${override.region}.` });
    }
    if (!subregions.has(String(override.subregion))) {
      issues.push({ file: REGION_POLICY_PATH, message: `Override ${id} uses unknown subregion ${override.subregion}.` });
    }
    for (const feature of (override.features || []) as JsonRecord[]) {
      const code = String(feature.adm1Code);
      const previous = claimed.get(code);
      if (previous) {
        issues.push({ file: REGION_POLICY_PATH, message: `${code} is claimed by both ${previous} and ${id}.` });
      }
      claimed.set(code, id);
    }
  }
}

function uniqueFieldValues(
  file: string,
  label: string,
  items: unknown,
  field: string,
  issues: ValidationIssue[],
) {
  if (!Array.isArray(items)) {
    return;
  }

  const seen = new Set<string>();
  for (const item of items) {
    const value =
      item && typeof item === "object" && field in item
        ? String((item as JsonRecord)[field] || "")
        : "";
    if (!value) {
      continue;
    }
    if (seen.has(value)) {
      issues.push({ file, message: `Duplicate ${label}: ${value}` });
    }
    seen.add(value);
  }
}

function collectSourceIds(value: unknown, sourceIds: Set<string>) {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectSourceIds(item, sourceIds);
    }
    return;
  }

  if (!value || typeof value !== "object") {
    return;
  }

  for (const [key, item] of Object.entries(value)) {
    if (key === "sourceId" && typeof item === "string") {
      sourceIds.add(item);
    } else {
      collectSourceIds(item, sourceIds);
    }
  }
}

function typedNameIssues(
  file: string,
  names: unknown,
  issues: ValidationIssue[],
) {
  if (!Array.isArray(names)) {
    return;
  }

  for (const message of validateTypedNames(names as TypedNameCandidate[])) {
    issues.push({ file, message });
  }
}

function validateOverlaySemantics(
  file: string,
  payload: JsonRecord,
  issues: ValidationIssue[],
) {
  const decisions = Array.isArray(payload.decisions) ? payload.decisions : [];
  uniqueIds(file, "editorial decision", decisions, issues);

  for (const item of decisions) {
    if (!item || typeof item !== "object") {
      continue;
    }

    const decision = item as JsonRecord;
    const action = decision.action;
    if (action === "add" && !decision.record) {
      issues.push({ file, message: `${decision.id}: add requires record` });
    }
    if (
      action === "override" &&
      !decision.fieldOverrides &&
      !decision.names &&
      !decision.media
    ) {
      issues.push({
        file,
        message: `${decision.id}: override has no fields, names, or media`,
      });
    }
    if (action === "merge" && !decision.mergeSourceIds) {
      issues.push({ file, message: `${decision.id}: merge requires mergeSourceIds` });
    }
    if (action === "split" && !decision.splitTargetIds) {
      issues.push({ file, message: `${decision.id}: split requires splitTargetIds` });
    }

    const names = decision.names as JsonRecord | undefined;
    typedNameIssues(file, names?.add, issues);
    const record = decision.record as JsonRecord | undefined;
    typedNameIssues(file, record?.names, issues);
  }
}

function validateCanonicalSemantics(
  file: string,
  payload: JsonRecord,
  issues: ValidationIssue[],
) {
  const records = Array.isArray(payload.records) ? payload.records : [];
  uniqueIds(file, "canonical record", records, issues);

  for (const item of records) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = item as JsonRecord;
    const names = Array.isArray(record.names)
      ? (record.names as TypedNameCandidate[])
      : [];
    typedNameIssues(file, names, issues);

    if (!names.some((name) => name.displayEligible)) {
      issues.push({
        file,
        message: `${record.id}: at least one name must be display eligible`,
      });
    }
    if (!names.some((name) => name.kind === "canonical")) {
      issues.push({
        file,
        message: `${record.id}: at least one canonical name is required`,
      });
    }
  }
}

function validateMediaSemantics(
  root: string,
  file: string,
  payload: JsonRecord,
  issues: ValidationIssue[],
) {
  const media = Array.isArray(payload.media) ? payload.media : [];
  uniqueIds(file, "media record", media, issues);

  for (const item of media) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const mediaRecord = item as JsonRecord;
    const asset = mediaRecord.asset as JsonRecord | undefined;
    if (asset?.localPath) {
      const localPath = path.resolve(root, String(asset.localPath));
      if (!existsSync(localPath)) {
        issues.push({
          file,
          message: `${mediaRecord.id}: missing local media asset ${asset.localPath}`,
        });
      }
    }
  }
}

function validateBakeoffSemantics(
  configFile: string,
  config: JsonRecord,
  outputFile: string,
  output: JsonRecord,
  release: JsonRecord,
  issues: ValidationIssue[],
) {
  const configJurisdictions = Array.isArray(config.jurisdictions)
    ? config.jurisdictions
    : [];
  const outputJurisdictions = Array.isArray(output.jurisdictions)
    ? output.jurisdictions
    : [];
  uniqueIds(configFile, "bake-off jurisdiction", configJurisdictions, issues);
  uniqueIds(outputFile, "bake-off jurisdiction", outputJurisdictions, issues);

  const configIds = configJurisdictions
    .map((item) =>
      item && typeof item === "object" && "id" in item
        ? String((item as { id?: unknown }).id || "")
        : "",
    )
    .filter(Boolean)
    .sort();
  const outputIds = outputJurisdictions
    .map((item) =>
      item && typeof item === "object" && "id" in item
        ? String((item as { id?: unknown }).id || "")
        : "",
    )
    .filter(Boolean)
    .sort();
  if (JSON.stringify(configIds) !== JSON.stringify(outputIds)) {
    issues.push({
      file: outputFile,
      message: "Baked jurisdiction IDs do not match the review config",
    });
  }

  for (const item of outputJurisdictions) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const jurisdiction = item as JsonRecord;
    uniqueFieldValues(
      outputFile,
      `${jurisdiction.id} Overture division`,
      jurisdiction.divisions,
      "overtureId",
      issues,
    );
    const boundarySummary = jurisdiction.boundarySummary as JsonRecord | undefined;
    uniqueFieldValues(
      outputFile,
      `${jurisdiction.id} boundary sample`,
      boundarySummary?.samplePairs,
      "boundaryId",
      issues,
    );
  }

  const source = output.source as JsonRecord | undefined;
  if (source?.releaseId !== release.releaseId) {
    issues.push({
      file: outputFile,
      message: "Baked release does not match the explicit release pin",
    });
  }
  if (source?.license !== "ODbL-1.0") {
    issues.push({
      file: outputFile,
      message: "Overture review extract must retain the ODbL-1.0 license",
    });
  }
}

function validateAttributionSemantics(
  file: string,
  payload: JsonRecord,
  knownSources: Set<string>,
  issues: ValidationIssue[],
) {
  const runtimeFiles = Array.isArray(payload.runtimeFiles)
    ? payload.runtimeFiles
    : [];
  uniqueFieldValues(file, "attributed runtime path", runtimeFiles, "path", issues);

  for (const item of runtimeFiles) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const runtimeFile = item as JsonRecord;
    for (const sourceId of Array.isArray(runtimeFile.sources)
      ? runtimeFile.sources
      : []) {
      if (typeof sourceId === "string" && !knownSources.has(sourceId)) {
        issues.push({
          file,
          message: `${runtimeFile.path}: unknown attribution source ${sourceId}`,
        });
      }
    }
  }
}

type WorldGeometry = JsonRecord & {
  type?: string;
  arcs?: unknown;
  properties?: JsonRecord;
};

function geometriesOf(payload: JsonRecord): WorldGeometry[] {
  const objects = payload.objects as JsonRecord | undefined;
  if (!objects) {
    return [];
  }
  return Object.values(objects).flatMap((object) =>
    object &&
    typeof object === "object" &&
    Array.isArray((object as JsonRecord).geometries)
      ? ((object as JsonRecord).geometries as WorldGeometry[])
      : [],
  );
}

function hasGeometry(geometry: WorldGeometry) {
  return (
    typeof geometry.type === "string" &&
    Array.isArray(geometry.arcs) &&
    geometry.arcs.length > 0
  );
}

/**
 * The map can only draw what the topology holds. Catch the classes that have
 * slipped through before: a country with no drawable unit, a country-scope
 * chunk that no longer covers its units, and an outline entry that is missing
 * its source, license, or chunk.
 */
export function validateCountryGeometry(
  root: string,
  issues: ValidationIssue[],
) {
  const topologyPath = path.join(root, "public/data/admin1.topo.json");
  const topology = readTopology(topologyPath);
  const geometries = geometriesOf(topology);
  const chunks =
    topology.metadata &&
    typeof topology.metadata === "object" &&
    (topology.metadata as JsonRecord).detailChunks &&
    typeof (topology.metadata as JsonRecord).detailChunks === "object"
      ? ((topology.metadata as JsonRecord).detailChunks as Record<string, unknown>)
      : {};

  const byCountry = new Map<string, WorldGeometry[]>();
  for (const geometry of geometries) {
    const code = geometry.properties?.adm0_a3;
    if (typeof code !== "string" || !code || code === "-99") {
      continue;
    }
    const list = byCountry.get(code) || [];
    list.push(geometry);
    byCountry.set(code, list);
  }

  for (const [code, list] of byCountry) {
    if (!list.some(hasGeometry)) {
      issues.push({
        file: "public/data/admin1.topo.json",
        message: `${code}: no drawable geometry; the country would render as blank water.`,
      });
    }
  }

  for (const [code, chunkValue] of Object.entries(chunks)) {
    if (typeof chunkValue !== "string") {
      issues.push({
        file: "public/data/admin1.topo.json",
        message: `${code}: detailChunks entry is not a path.`,
      });
      continue;
    }

    const chunkFile = path.join(root, "public/data", chunkValue);
    if (!existsSync(chunkFile)) {
      issues.push({
        file: "public/data/admin1.topo.json",
        message: `${code}: detail chunk ${chunkValue} is missing.`,
      });
      continue;
    }

    const chunk = readTopology(chunkFile);
    const chunkGeometries = geometriesOf(chunk);
    if (!chunkGeometries.length) {
      issues.push({
        file: `public/data/${chunkValue}`,
        message: `${code}: detail chunk has no geometries.`,
      });
      continue;
    }

    const empty = chunkGeometries.filter((geometry) => !hasGeometry(geometry));
    if (empty.length) {
      issues.push({
        file: `public/data/${chunkValue}`,
        message: `${code}: ${empty.length} detail geometries are empty.`,
      });
    }

    const worldIds = new Set(
      (byCountry.get(code) || [])
        .map((geometry) => geometry.properties?.adm1_code)
        .filter((id): id is string => typeof id === "string" && Boolean(id)),
    );
    const chunkIds = new Set(
      chunkGeometries
        .map((geometry) => geometry.properties?.adm1_code)
        .filter((id): id is string => typeof id === "string" && Boolean(id)),
    );
    const missing = [...worldIds].filter((id) => !chunkIds.has(id));
    if (missing.length) {
      issues.push({
        file: `public/data/${chunkValue}`,
        message: `${code}: chunk does not cover ${missing.slice(0, 3).join(", ")}${missing.length > 3 ? "…" : ""}.`,
      });
    }

    const worldTransform = topology.transform as JsonRecord | undefined;
    const chunkTransform = chunk.transform as JsonRecord | undefined;
    const worldScale = Array.isArray(worldTransform?.scale)
      ? Number((worldTransform?.scale as number[])[0])
      : NaN;
    const chunkScale = Array.isArray(chunkTransform?.scale)
      ? Number((chunkTransform?.scale as number[])[0])
      : NaN;
    if (
      Number.isFinite(worldScale) &&
      Number.isFinite(chunkScale) &&
      chunkScale >= worldScale / 10
    ) {
      issues.push({
        file: `public/data/${chunkValue}`,
        message: `${code}: chunk grid is not meaningfully finer than the world grid.`,
      });
    }
  }

  const manifestPath = path.join(root, COUNTRY_OUTLINES_PATH);
  if (!existsSync(manifestPath)) {
    return 0;
  }

  const manifest = readJson(manifestPath);
  const entries = Array.isArray(manifest.outlines)
    ? (manifest.outlines as JsonRecord[])
    : [];
  const allowedRoot = path.resolve(root, "data/canonical/geometry") + path.sep;

  for (const entry of entries) {
    const code = String(entry.countryCode || "");
    if (!code) {
      issues.push({ file: COUNTRY_OUTLINES_PATH, message: "An outline entry has no countryCode." });
      continue;
    }
    for (const field of ["adm1Code", "path", "source", "sourceUrl", "license", "licenseUrl", "retrieved"]) {
      if (typeof entry[field] !== "string" || !String(entry[field]).trim()) {
        issues.push({
          file: COUNTRY_OUTLINES_PATH,
          message: `${code}: outline entry is missing ${field}.`,
        });
      }
    }

    const outlinePath = path.resolve(root, String(entry.path || ""));
    if (!outlinePath.startsWith(allowedRoot)) {
      issues.push({
        file: COUNTRY_OUTLINES_PATH,
        message: `${code}: outline path must stay under data/canonical/geometry.`,
      });
    } else if (!existsSync(outlinePath)) {
      issues.push({
        file: COUNTRY_OUTLINES_PATH,
        message: `${code}: outline file ${entry.path} is missing.`,
      });
    }

    const list = byCountry.get(code) || [];
    if (list.length !== 1) {
      issues.push({
        file: COUNTRY_OUTLINES_PATH,
        message: `${code}: outlines only support a single playable unit, found ${list.length}.`,
      });
    } else if (list[0].properties?.adm1_code !== entry.adm1Code) {
      issues.push({
        file: COUNTRY_OUTLINES_PATH,
        message: `${code}: outline entry names ${String(entry.adm1Code)}, world has ${String(list[0].properties?.adm1_code)}.`,
      });
    }

    if (typeof chunks[code] !== "string") {
      issues.push({
        file: COUNTRY_OUTLINES_PATH,
        message: `${code}: outline entry has no detail chunk.`,
      });
    }
  }

  return entries.length;
}

function validateJapanMigrationSemantics(
  root: string,
  file: string,
  payload: JsonRecord,
  identityRegistry: JsonRecord,
  issues: ValidationIssue[],
) {
  const records = Array.isArray(payload.records) ? payload.records : [];
  if (records.length !== 47) {
    issues.push({ file, message: `Japan policy requires 47 records, found ${records.length}` });
  }

  const isoCodes = new Set<string>();
  const overtureIds = new Set<string>();
  const identities = Array.isArray(identityRegistry.identities)
    ? (identityRegistry.identities as JsonRecord[])
    : [];
  const identityByIso = new Map<string, string>();
  uniqueFieldValues(
    "data/canonical/identities/japan.json",
    "Japan project identity",
    identities,
    "projectId",
    issues,
  );
  for (const identity of identities) {
    const identifiers = Array.isArray(identity.matchIdentifiers)
      ? (identity.matchIdentifiers as JsonRecord[])
      : [];
    for (const identifier of identifiers) {
      if (
        identifier.system === "iso-3166-2" &&
        typeof identifier.value === "string"
      ) {
        if (identityByIso.has(identifier.value)) {
          issues.push({
            file: "data/canonical/identities/japan.json",
            message: `Duplicate registry ISO match ${identifier.value}`,
          });
        }
        identityByIso.set(identifier.value, String(identity.projectId));
      }
    }
  }
  if (identityByIso.size !== 47) {
    issues.push({
      file: "data/canonical/identities/japan.json",
      message: `Japan registry requires 47 ISO matches, found ${identityByIso.size}`,
    });
  }
  for (const item of records) {
    if (!item || typeof item !== "object") {
      continue;
    }
    const record = item as JsonRecord;
    const identifiers = Array.isArray(record.identifiers)
      ? (record.identifiers as JsonRecord[])
      : [];
    const iso = identifiers.find((identifier) => identifier.system === "iso-3166-2")
      ?.value;
    const overture = identifiers.find(
      (identifier) => identifier.system === "overture-gers",
    )?.value;
    if (typeof iso !== "string" || !/^JP-[0-9]{2}$/.test(iso)) {
      issues.push({ file, message: `${record.id}: missing valid Japan ISO crosswalk` });
    } else {
      isoCodes.add(iso);
      if (record.id !== identityByIso.get(iso)) {
        issues.push({
          file,
          message: `${record.id}: does not match the project identity registry for ${iso}`,
        });
      }
    }
    if (typeof overture !== "string" || !overture) {
      issues.push({ file, message: `${record.id}: missing Overture GERS cross-reference` });
    } else {
      overtureIds.add(overture);
    }
  }
  if (isoCodes.size !== records.length) {
    issues.push({ file, message: "Japan ISO crosswalks are not unique" });
  }
  if (overtureIds.size !== records.length) {
    issues.push({ file, message: "Japan Overture cross-references are not unique" });
  }

  const topologyPath = path.join(root, "public/data/admin1.topo.json");
  const topology = readTopology(topologyPath);
  const objects = topology.objects as JsonRecord | undefined;
  const geometries = objects
    ? Object.values(objects).flatMap((object) =>
        object && typeof object === "object" &&
        "geometries" in object &&
        Array.isArray((object as JsonRecord).geometries)
          ? ((object as JsonRecord).geometries as unknown[])
          : [],
      )
    : [];
  const japanGeometries = geometries.filter((geometry) => {
    const properties =
      geometry && typeof geometry === "object"
        ? ((geometry as JsonRecord).properties as JsonRecord | undefined)
        : undefined;
    return properties?.adm0_a3 === "JPN";
  });
  const migrated = japanGeometries.filter((geometry) => {
    const properties = (geometry as JsonRecord).properties as JsonRecord;
    return (
      typeof properties.canonical_id === "string" &&
      typeof properties.overture_id === "string" &&
      properties.canonical_source_release === "2026-08-19.0" &&
      Array.isArray(properties.canonical_names)
    );
  });
  if (japanGeometries.length !== 47 || migrated.length !== 47) {
    issues.push({
      file: "public/data/admin1.topo.json",
      message: `Expected 47 canonically migrated Japan geometries, found ${migrated.length}/${japanGeometries.length}`,
    });
  }
}

function validateMexicoMigrationSemantics(
  root: string,
  file: string,
  payload: JsonRecord,
  identityRegistry: JsonRecord,
  issues: ValidationIssue[],
) {
  const records = Array.isArray(payload.records)
    ? (payload.records as JsonRecord[])
    : [];
  if (records.length !== 32) {
    issues.push({
      file,
      message: `Mexico policy requires 32 records, found ${records.length}`,
    });
  }

  const identities = Array.isArray(identityRegistry.identities)
    ? (identityRegistry.identities as JsonRecord[])
    : [];
  uniqueFieldValues(
    "data/canonical/identities/mexico.json",
    "Mexico project identity",
    identities,
    "projectId",
    issues,
  );
  if (identities.length !== 32) {
    issues.push({
      file: "data/canonical/identities/mexico.json",
      message: `Mexico registry requires 32 identities, found ${identities.length}`,
    });
  }

  const identityByProjectId = new Map(
    identities.map((identity) => [String(identity.projectId), identity]),
  );
  const overtureIds = new Set<string>();
  for (const record of records) {
    const projectId = String(record.id || "");
    const identity = identityByProjectId.get(projectId);
    if (!identity) {
      issues.push({ file, message: `${projectId}: missing project identity registry entry` });
      continue;
    }
    const identifiers = Array.isArray(record.identifiers)
      ? (record.identifiers as JsonRecord[])
      : [];
    const registryIdentifiers = Array.isArray(identity.matchIdentifiers)
      ? (identity.matchIdentifiers as JsonRecord[])
      : [];
    const currentIso = registryIdentifiers.find(
      (identifier) => identifier.system === "iso-3166-2",
    )?.value;
    if (
      typeof currentIso !== "string" ||
      !identifiers.some(
        (identifier) =>
          identifier.system === "iso-3166-2" &&
          identifier.value === currentIso,
      )
    ) {
      issues.push({ file, message: `${projectId}: missing current Mexico ISO crosswalk` });
    }
    const overture = identifiers.find(
      (identifier) => identifier.system === "overture-gers",
    )?.value;
    if (typeof overture !== "string" || !overture) {
      issues.push({ file, message: `${projectId}: missing Overture GERS cross-reference` });
    } else {
      overtureIds.add(overture);
    }
  }
  if (overtureIds.size !== records.length) {
    issues.push({ file, message: "Mexico Overture cross-references are not unique" });
  }

  const mexicoCity = records.find(
    (record) => record.id === "sq-subdivision-mx-cmx",
  );
  const mexicoCityIdentifiers = Array.isArray(mexicoCity?.identifiers)
    ? (mexicoCity?.identifiers as JsonRecord[])
    : [];
  const mexicoCityNames = Array.isArray(mexicoCity?.names)
    ? (mexicoCity?.names as JsonRecord[])
    : [];
  const mexicoCityPostal =
    mexicoCity?.codes && typeof mexicoCity.codes === "object"
      ? ((mexicoCity.codes as JsonRecord).postal as JsonRecord[] | undefined)
      : undefined;
  for (const iso of ["MX-CMX", "MX-DIF"]) {
    if (
      !mexicoCityIdentifiers.some(
        (identifier) =>
          identifier.system === "iso-3166-2" && identifier.value === iso,
      )
    ) {
      issues.push({ file, message: `Mexico City must retain identifier ${iso}` });
    }
  }
  if (!mexicoCityPostal?.some((code) => code.value === "DF")) {
    issues.push({ file, message: "Mexico City must retain DF as a stored postal code" });
  }
  const editorialCdmx = mexicoCityNames.find(
    (name) =>
      name.value === "CDMX" &&
      name.kind === "abbreviation" &&
      name.acceptedAsAnswer === true &&
      name.editorialDecision &&
      typeof name.editorialDecision === "object",
  );
  if (!editorialCdmx) {
    issues.push({ file, message: "Mexico City must retain the reviewed CDMX answer" });
  }
  for (const rejectedCode of ["MX-CMX", "CMX", "DF"]) {
    if (
      mexicoCityNames.some(
        (name) => name.value === rejectedCode && name.acceptedAsAnswer === true,
      )
    ) {
      issues.push({
        file,
        message: `Mexico City code ${rejectedCode} must not be an accepted name`,
      });
    }
  }

  const topology = readTopology(path.join(root, "public/data/admin1.topo.json"));
  const objects = topology.objects as JsonRecord | undefined;
  const geometries = objects
    ? Object.values(objects).flatMap((object) =>
        object && typeof object === "object" &&
        "geometries" in object &&
        Array.isArray((object as JsonRecord).geometries)
          ? ((object as JsonRecord).geometries as unknown[])
          : [],
      )
    : [];
  const mexicoGeometries = geometries.filter((geometry) => {
    const properties =
      geometry && typeof geometry === "object"
        ? ((geometry as JsonRecord).properties as JsonRecord | undefined)
        : undefined;
    return properties?.adm0_a3 === "MEX";
  });
  const migrated = mexicoGeometries.filter((geometry) => {
    const properties = (geometry as JsonRecord).properties as JsonRecord;
    return (
      typeof properties.canonical_id === "string" &&
      typeof properties.overture_id === "string" &&
      properties.canonical_source_release === "2026-08-19.0" &&
      Array.isArray(properties.canonical_names)
    );
  });
  if (mexicoGeometries.length !== 33 || migrated.length !== 32) {
    issues.push({
      file: "public/data/admin1.topo.json",
      message: `Expected 32 playable migrations plus one legacy Mexico placeholder, found ${migrated.length}/${mexicoGeometries.length}`,
    });
  }
}

function validateReplacementSemantics(
  root: string,
  job: ReplacementJob,
  releaseId: string,
  payload: JsonRecord,
  identityRegistry: JsonRecord,
  issues: ValidationIssue[],
) {
  const { config } = job;
  const file = job.recordsPath;
  const records = Array.isArray(payload.records) ? (payload.records as JsonRecord[]) : [];
  if (records.length !== config.expectedCount) {
    issues.push({
      file,
      message: `${config.label} policy requires ${config.expectedCount} records, found ${records.length}`,
    });
  }

  const identities = Array.isArray(identityRegistry.identities)
    ? (identityRegistry.identities as JsonRecord[])
    : [];
  uniqueFieldValues(
    job.identityPath,
    `${config.label} project identity`,
    identities,
    "projectId",
    issues,
  );
  if (identities.length !== config.expectedCount) {
    issues.push({
      file: job.identityPath,
      message: `${config.label} registry requires ${config.expectedCount} identities, found ${identities.length}`,
    });
  }

  const retired = Array.isArray(identityRegistry.retiredLegacyRows)
    ? (identityRegistry.retiredLegacyRows as JsonRecord[])
    : [];
  const matchedLegacy = identities.flatMap((identity) =>
    (Array.isArray(identity.matchIdentifiers) ? (identity.matchIdentifiers as JsonRecord[]) : [])
      .filter((identifier) => identifier.system === "natural-earth-adm1")
      .map((identifier) => String(identifier.value)),
  );
  if (matchedLegacy.length + retired.length !== config.expectedLegacyCount) {
    issues.push({
      file: job.identityPath,
      message: `${config.label}: ${matchedLegacy.length} matched + ${retired.length} retired legacy rows do not account for all ${config.expectedLegacyCount}`,
    });
  }
  if (new Set([...matchedLegacy, ...retired.map((row) => String(row.adm1Code))]).size !==
    matchedLegacy.length + retired.length) {
    issues.push({ file: job.identityPath, message: `${config.label}: a legacy row is both matched and retired, or repeated` });
  }

  const projectIds = new Set(identities.map((identity) => String(identity.projectId)));
  const overtureIds = new Set<string>();
  for (const record of records) {
    if (!projectIds.has(String(record.id))) {
      issues.push({ file, message: `${record.id}: missing project identity registry entry` });
    }
    const identifiers = Array.isArray(record.identifiers)
      ? (record.identifiers as JsonRecord[])
      : [];
    const overture = identifiers.find((identifier) => identifier.system === "overture-gers")?.value;
    if (typeof overture !== "string" || !overture) {
      issues.push({ file, message: `${record.id}: missing Overture GERS cross-reference` });
    } else {
      overtureIds.add(overture);
    }
    const geometryReferences = Array.isArray(record.geometryReferences)
      ? (record.geometryReferences as JsonRecord[])
      : [];
    if (
      !geometryReferences.some(
        (reference) =>
          reference.availability === "embedded-runtime" &&
          String(reference.id).startsWith("overture-division-area:"),
      )
    ) {
      issues.push({ file, message: `${record.id}: no embedded Overture geometry reference` });
    }
  }
  if (overtureIds.size !== records.length) {
    issues.push({ file, message: `${config.label} Overture cross-references are not unique` });
  }

  if (job.supplementPath) {
    const supplement = readJson(path.join(root, job.supplementPath));
    const units = Array.isArray(supplement.units) ? (supplement.units as JsonRecord[]) : [];
    uniqueFieldValues(job.supplementPath, `${config.label} supplement Wikidata ID`, units, "wikidata", issues);
    const recordWikidata = new Set(
      records.flatMap((record) =>
        (Array.isArray(record.identifiers) ? (record.identifiers as JsonRecord[]) : [])
          .filter((identifier) => identifier.system === "wikidata")
          .map((identifier) => String(identifier.value)),
      ),
    );
    for (const unit of units) {
      if (!/^Q[0-9]+$/.test(String(unit.wikidata)) || !String(unit.labelEn || "").trim()) {
        issues.push({
          file: job.supplementPath,
          message: `${unit.wikidata}: needs a Wikidata ID and an English label`,
        });
      } else if (!recordWikidata.has(String(unit.wikidata))) {
        issues.push({
          file: job.supplementPath,
          message: `${unit.wikidata}: supplement entry matches no ${config.label} record`,
        });
      }
    }
  }

  const topology = readTopology(path.join(root, "public/data/admin1.topo.json"));
  const objects = topology.objects as JsonRecord | undefined;
  const geometries = objects
    ? Object.values(objects).flatMap((object) =>
        object && typeof object === "object" && Array.isArray((object as JsonRecord).geometries)
          ? ((object as JsonRecord).geometries as JsonRecord[])
          : [],
      )
    : [];
  const country = geometries.filter(
    (geometry) =>
      (geometry.properties as JsonRecord | undefined)?.adm0_a3 === config.legacyCountryCode,
  );
  const migrated = country.filter((geometry) => {
    const properties = geometry.properties as JsonRecord;
    return (
      typeof properties.canonical_id === "string" &&
      typeof properties.overture_id === "string" &&
      properties.canonical_source_release === releaseId &&
      Array.isArray(properties.canonical_names)
    );
  });
  if (country.length !== config.expectedCount || migrated.length !== config.expectedCount) {
    issues.push({
      file: "public/data/admin1.topo.json",
      message: `Expected ${config.expectedCount} canonical ${config.label} geometries, found ${migrated.length}/${country.length}`,
    });
  }
}

export function validateFoundationDocuments(root = defaultRoot): ValidationResult {
  const issues: ValidationIssue[] = [];
  const schemaPath = path.join(
    root,
    "data/canonical/schema/foundation.schema.json",
  );
  const schema = readJson(schemaPath);
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  ajv.addSchema(schema, schemaId);

  const validators = new Map<string, ReturnType<typeof ajv.compile>>();
  const loaded = new Map<string, JsonRecord>();
  for (const document of documents) {
    const absolutePath = path.join(root, document.file);
    const payload = readJson(absolutePath);
    loaded.set(document.file, payload);
    // compile once per definition; hundreds of country records share one
    let validate = validators.get(document.definition);
    if (!validate) {
      validate = ajv.compile({ $ref: `${schemaId}#/$defs/${document.definition}` });
      validators.set(document.definition, validate);
    }

    if (!validate(payload)) {
      for (const error of validate.errors || []) {
        issues.push({ file: document.file, message: ajvMessage(error) });
      }
    }
  }

  const sources = loaded.get("data/canonical/sources.json")?.sources;
  const policies = loaded.get("data/canonical/policies/jurisdictions.json")?.policies;
  const decisions = loaded.get("data/canonical/editorial/overlays.json")?.decisions;
  const media = loaded.get("data/canonical/media.json")?.media;
  const exampleRecords = loaded.get("data/canonical/examples/mexico-city.json")?.records;
  const japanRecords = loaded.get("data/canonical/records/japan.json")?.records;
  const mexicoRecords = loaded.get("data/canonical/records/mexico.json")?.records;
  const replacementRecords = REPLACEMENT_JOBS.flatMap((job) => {
    const value = loaded.get(job.recordsPath)?.records;
    return Array.isArray(value) ? value : [];
  });
  const records = [
    ...(Array.isArray(exampleRecords) ? exampleRecords : []),
    ...(Array.isArray(japanRecords) ? japanRecords : []),
    ...(Array.isArray(mexicoRecords) ? mexicoRecords : []),
    ...replacementRecords,
  ];
  const bakeoffConfig = loaded.get("data/canonical/bakeoff/config.json") || {};
  const bakeoffOutput =
    loaded.get("data/canonical/bakeoff/overture-2026-08-19.0.json") || {};

  uniqueIds("data/canonical/sources.json", "source", sources, issues);
  uniqueIds(
    "data/canonical/policies/jurisdictions.json",
    "jurisdiction policy",
    policies,
    issues,
  );
  validateOverlaySemantics(
    "data/canonical/editorial/overlays.json",
    loaded.get("data/canonical/editorial/overlays.json") || {},
    issues,
  );
  validateCanonicalSemantics(
    "data/canonical/examples/mexico-city.json",
    loaded.get("data/canonical/examples/mexico-city.json") || {},
    issues,
  );
  validateCanonicalSemantics(
    "data/canonical/records/japan.json",
    loaded.get("data/canonical/records/japan.json") || {},
    issues,
  );
  validateCanonicalSemantics(
    "data/canonical/records/mexico.json",
    loaded.get("data/canonical/records/mexico.json") || {},
    issues,
  );
  validateRegionSemantics(root, loaded.get(REGION_POLICY_PATH), issues);
  validateEntities(root, loaded.get(ENTITIES_PATH), issues);
  validatePlayableLevels(root, loaded.get(PLAYABLE_LEVELS_PATH), issues);
  const policyJobs = Array.isArray(loaded.get(REPLACEMENT_POLICY_PATH)?.jobs)
    ? (loaded.get(REPLACEMENT_POLICY_PATH)?.jobs as JsonRecord[])
    : [];
  uniqueFieldValues(REPLACEMENT_POLICY_PATH, "replacement slug", policyJobs, "slug", issues);
  uniqueFieldValues(REPLACEMENT_POLICY_PATH, "replacement jurisdiction", policyJobs, "id", issues);
  uniqueFieldValues(
    REPLACEMENT_POLICY_PATH,
    "replaced Natural Earth country",
    policyJobs,
    "legacyCountryCode",
    issues,
  );
  for (const job of REPLACEMENT_JOBS) {
    validateCanonicalSemantics(job.recordsPath, loaded.get(job.recordsPath) || {}, issues);
  }
  uniqueIds(
    "production canonical record documents",
    "canonical record",
    [
      ...(Array.isArray(japanRecords) ? japanRecords : []),
      ...(Array.isArray(mexicoRecords) ? mexicoRecords : []),
      ...replacementRecords,
    ],
    issues,
  );
  validateMediaSemantics(
    root,
    "data/canonical/media.json",
    loaded.get("data/canonical/media.json") || {},
    issues,
  );

  const knownSources = new Set(
    Array.isArray(sources)
      ? sources
          .map((source) =>
            source && typeof source === "object" && "id" in source
              ? String((source as { id?: unknown }).id || "")
              : "",
          )
          .filter(Boolean)
      : [],
  );
  validateAttributionSemantics(
    "public/data/data-attribution.json",
    loaded.get("public/data/data-attribution.json") || {},
    knownSources,
    issues,
  );
  const referencedSources = new Set<string>();
  for (const [file, payload] of loaded) {
    if (file !== "data/canonical/sources.json") {
      collectSourceIds(payload, referencedSources);
    }
  }
  for (const sourceId of referencedSources) {
    if (!knownSources.has(sourceId)) {
      issues.push({
        file: "data/canonical/sources.json",
        message: `Missing source-ledger entry for ${sourceId}`,
      });
    }
  }

  const release = loaded.get("data/canonical/overture-release.json");
  if (release?.releaseId !== "2026-08-19.0") {
    issues.push({
      file: "data/canonical/overture-release.json",
      message: "Proof of concept must remain pinned to 2026-08-19.0",
    });
  }
  validateBakeoffSemantics(
    "data/canonical/bakeoff/config.json",
    bakeoffConfig,
    "data/canonical/bakeoff/overture-2026-08-19.0.json",
    bakeoffOutput,
    release || {},
    issues,
  );
  validateJapanMigrationSemantics(
    root,
    "data/canonical/records/japan.json",
    loaded.get("data/canonical/records/japan.json") || {},
    loaded.get("data/canonical/identities/japan.json") || {},
    issues,
  );
  validateMexicoMigrationSemantics(
    root,
    "data/canonical/records/mexico.json",
    loaded.get("data/canonical/records/mexico.json") || {},
    loaded.get("data/canonical/identities/mexico.json") || {},
    issues,
  );

  validateBakeoffSemantics(
    REPLACEMENT_CONFIG_PATH,
    loaded.get(REPLACEMENT_CONFIG_PATH) || {},
    REPLACEMENT_EXTRACT_PATH,
    loaded.get(REPLACEMENT_EXTRACT_PATH) || {},
    loaded.get(REPLACEMENT_RELEASE_PATH) || {},
    issues,
  );
  for (const job of REPLACEMENT_JOBS) {
    validateReplacementSemantics(
      root,
      job,
      String(loaded.get(job.releasePath)?.releaseId || ""),
      loaded.get(job.recordsPath) || {},
      loaded.get(job.identityPath) || {},
      issues,
    );
  }

  const outlineCount = validateCountryGeometry(root, issues);

  const bakeoffJurisdictions = Array.isArray(bakeoffOutput.jurisdictions)
    ? bakeoffOutput.jurisdictions
    : [];
  const bakeoffDivisionCount = bakeoffJurisdictions.reduce(
    (count, item) =>
      count +
      (item &&
      typeof item === "object" &&
      "divisions" in item &&
      Array.isArray((item as { divisions?: unknown }).divisions)
        ? (item as { divisions: unknown[] }).divisions.length
        : 0),
    0,
  );

  const administrativeSystems = validateAdministrativeSystems(root);
  issues.push(...administrativeSystems.issues);

  return {
    documentCount: documents.length,
    recordCount: records.length,
    decisionCount: Array.isArray(decisions) ? decisions.length : 0,
    policyCount: Array.isArray(policies) ? policies.length : 0,
    mediaCount: Array.isArray(media) ? media.length : 0,
    sourceCount: Array.isArray(sources) ? sources.length : 0,
    bakeoffJurisdictionCount: bakeoffJurisdictions.length,
    bakeoffDivisionCount,
    outlineCount,
    administrativeCountryCount: administrativeSystems.countryCount,
    administrativeSystemCount: administrativeSystems.systemCount,
    administrativeLevelCount: administrativeSystems.levelCount,
    administrativeSourceCount: administrativeSystems.sourceCount,
    issues,
  };
}

function main() {
  const result = validateFoundationDocuments();

  if (result.issues.length) {
    for (const issue of result.issues) {
      console.error(`${issue.file}: ${issue.message}`);
    }
    process.exitCode = 1;
    return;
  }

  console.log(
    [
      `Validated ${result.documentCount} canonical foundation documents`,
      `${result.recordCount} canonical records`,
      `${result.decisionCount} editorial decision`,
      `${result.policyCount} jurisdiction policies`,
      `${result.mediaCount} manual media records`,
      `${result.sourceCount} source ledger entries`,
      `${result.bakeoffDivisionCount} bake-off candidates across ${result.bakeoffJurisdictionCount} cases`,
      `${result.outlineCount} country outline fallbacks`,
      `${result.administrativeLevelCount} catalogued administrative levels across ${result.administrativeCountryCount} countries`,
    ].join("; "),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  main();
}
