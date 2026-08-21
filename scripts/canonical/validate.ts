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
    file: "data/canonical/bakeoff/config.json",
    definition: "bakeoffConfigDocument",
  },
  {
    file: "data/canonical/bakeoff/overture-2026-08-19.0.json",
    definition: "overtureBakeoffDocument",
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
  const records = loaded.get("data/canonical/examples/mexico-city.json")?.records;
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
    recordCount: Array.isArray(records) ? records.length : 0,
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
      `${result.recordCount} example record`,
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
