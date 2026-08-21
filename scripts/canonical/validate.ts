import Ajv2020, { type ErrorObject } from "ajv/dist/2020.js";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateTypedNames,
  type TypedNameCandidate,
} from "../../src/domain/canonical";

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
] as const;

function readJson(filePath: string) {
  return JSON.parse(readFileSync(filePath, "utf8")) as JsonRecord;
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
  const topology = readJson(topologyPath);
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

  const topology = readJson(path.join(root, "public/data/admin1.topo.json"));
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

export function validateFoundationDocuments(root = defaultRoot): ValidationResult {
  const issues: ValidationIssue[] = [];
  const schemaPath = path.join(
    root,
    "data/canonical/schema/foundation.schema.json",
  );
  const schema = readJson(schemaPath);
  const ajv = new Ajv2020({ allErrors: true, strict: true });
  ajv.addSchema(schema, schemaId);

  const loaded = new Map<string, JsonRecord>();
  for (const document of documents) {
    const absolutePath = path.join(root, document.file);
    const payload = readJson(absolutePath);
    loaded.set(document.file, payload);
    const validate = ajv.compile({
      $ref: `${schemaId}#/$defs/${document.definition}`,
    });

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
  const records = [
    ...(Array.isArray(exampleRecords) ? exampleRecords : []),
    ...(Array.isArray(japanRecords) ? japanRecords : []),
    ...(Array.isArray(mexicoRecords) ? mexicoRecords : []),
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
  uniqueIds(
    "production canonical record documents",
    "canonical record",
    [
      ...(Array.isArray(japanRecords) ? japanRecords : []),
      ...(Array.isArray(mexicoRecords) ? mexicoRecords : []),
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

  return {
    documentCount: documents.length,
    recordCount: records.length,
    decisionCount: Array.isArray(decisions) ? decisions.length : 0,
    policyCount: Array.isArray(policies) ? policies.length : 0,
    mediaCount: Array.isArray(media) ? media.length : 0,
    sourceCount: Array.isArray(sources) ? sources.length : 0,
    bakeoffJurisdictionCount: bakeoffJurisdictions.length,
    bakeoffDivisionCount,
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
    ].join("; "),
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  main();
}
