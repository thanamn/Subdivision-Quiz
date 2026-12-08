import Ajv from "ajv";
import { readFileSync } from "node:fs";
import path from "node:path";

export const ADMINISTRATIVE_SYSTEMS_PATH = "data/canonical/systems/catalog.json";
export const ADMINISTRATIVE_SYSTEMS_SCHEMA_PATH =
  "data/canonical/schema/administrative-systems.schema.json";

export type AdministrativeSystemsIssue = {
  file: string;
  message: string;
};

export type AdministrativeSystemsResult = {
  countryCount: number;
  systemCount: number;
  levelCount: number;
  sourceCount: number;
  issues: AdministrativeSystemsIssue[];
};

type JsonRecord = Record<string, unknown>;

function readJson(root: string, relativePath: string) {
  return JSON.parse(readFileSync(path.join(root, relativePath), "utf8")) as JsonRecord;
}

function records(value: unknown): JsonRecord[] {
  return Array.isArray(value) ? (value as JsonRecord[]) : [];
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

/**
 * Validates the administrative-systems catalog against its schema and the
 * cross-document rules the runtime will eventually depend on. The catalog is
 * source evidence, not runtime data, so this is deliberately separate from the
 * foundation schema.
 */
export function validateAdministrativeSystemsDocument(
  catalog: Record<string, unknown>,
  schema: Record<string, unknown>,
): AdministrativeSystemsResult {
  const issues: AdministrativeSystemsIssue[] = [];

  const ajv = new Ajv({ allErrors: true, strict: false });
  const validate = ajv.compile(schema);
  if (!validate(catalog)) {
    for (const error of validate.errors || []) {
      issues.push({
        file: ADMINISTRATIVE_SYSTEMS_PATH,
        message: `${error.instancePath || "/"} ${error.message || "is invalid"}`,
      });
    }
  }

  const countries = records(catalog.countries);
  const sources = records(catalog.sources);
  const sourceIds = new Set<string>();
  for (const source of sources) {
    const id = text(source.id);
    if (sourceIds.has(id)) {
      issues.push({
        file: ADMINISTRATIVE_SYSTEMS_PATH,
        message: `duplicate source id: ${id}`,
      });
    }
    sourceIds.add(id);

    if (source.type === "wikipedia") {
      const revisionId = Number(source.revisionId);
      const timestamp = text(source.revisionTimestamp);
      const url = text(source.url);
      if (!Number.isInteger(revisionId) || revisionId <= 0) {
        issues.push({
          file: ADMINISTRATIVE_SYSTEMS_PATH,
          message: `Wikipedia source ${id} has no pinned revision`,
        });
      }
      if (!/^\d{4}-\d{2}-\d{2}T/.test(timestamp)) {
        issues.push({
          file: ADMINISTRATIVE_SYSTEMS_PATH,
          message: `Wikipedia source ${id} has no revision timestamp`,
        });
      }
      if (!url.includes(`oldid=${revisionId}`)) {
        issues.push({
          file: ADMINISTRATIVE_SYSTEMS_PATH,
          message: `Wikipedia source ${id} does not use its oldid URL`,
        });
      }
    }
  }

  const countryCodes = new Set<string>();
  let systemCount = 0;
  let levelCount = 0;

  for (const country of countries) {
    const countryCode = text(country.code);
    if (countryCodes.has(countryCode)) {
      issues.push({
        file: ADMINISTRATIVE_SYSTEMS_PATH,
        message: `duplicate country code: ${countryCode}`,
      });
    }
    countryCodes.add(countryCode);

    const systems = records(country.systems);
    const systemsById = new Map<string, JsonRecord>();
    const systemIds = new Set<string>();
    for (const system of systems) {
      const systemId = text(system.id);
      if (systemIds.has(systemId)) {
        issues.push({
          file: ADMINISTRATIVE_SYSTEMS_PATH,
          message: `${countryCode}: duplicate system id ${systemId}`,
        });
      }
      systemIds.add(systemId);
      systemsById.set(systemId, system);
      systemCount += 1;
    }

    const defaultParts = text(country.defaultLevelId).split("/");
    const defaultSystem = systemsById.get(defaultParts[0]);
    if (
      defaultParts.length !== 2 ||
      !defaultSystem ||
      !records(defaultSystem.levels).some((level) => level.id === defaultParts[1])
    ) {
      issues.push({
        file: ADMINISTRATIVE_SYSTEMS_PATH,
        message: `${countryCode}: defaultLevelId does not resolve (${country.defaultLevelId})`,
      });
    }

    for (const system of systems) {
      const systemId = text(system.id);
      const parentSystemId = text(system.parentSystemId);
      if (parentSystemId && !systemsById.has(parentSystemId)) {
        issues.push({
          file: ADMINISTRATIVE_SYSTEMS_PATH,
          message: `${countryCode}/${systemId}: parentSystemId ${parentSystemId} does not exist`,
        });
      }

      const levels = records(system.levels);
      const levelIds = new Set(levels.map((level) => text(level.id)));
      for (const level of levels) {
        levelCount += 1;
        const levelId = text(level.id);
        const label = `${countryCode}/${systemId}/${levelId}`;

        for (const parentId of Array.isArray(level.parentLevelIds)
          ? level.parentLevelIds.map(text)
          : []) {
          const [parentSystemIdPart, parentLevelId] = parentId.includes("/")
            ? parentId.split("/")
            : [systemId, parentId];
          const parentSystem = systemsById.get(parentSystemIdPart);
          if (!parentSystem || !records(parentSystem.levels).some((item) => item.id === parentLevelId)) {
            issues.push({
              file: ADMINISTRATIVE_SYSTEMS_PATH,
              message: `${label}: parent ${parentId} does not resolve`,
            });
          }
        }

        const levelSources = Array.isArray(level.sources) ? level.sources.map(text) : [];
        if (levelSources.length === 0) {
          issues.push({
            file: ADMINISTRATIVE_SYSTEMS_PATH,
            message: `${label}: has no sources`,
          });
        }
        for (const sourceId of levelSources) {
          if (!sourceIds.has(sourceId)) {
            issues.push({
              file: ADMINISTRATIVE_SYSTEMS_PATH,
              message: `${label}: source ${sourceId} does not exist`,
            });
          }
        }

        const countStatus = text(level.countStatus);
        const expectedCount = level.expectedCount;
        if (countStatus === "reported" || countStatus === "estimated") {
          if (!Number.isInteger(expectedCount)) {
            issues.push({
              file: ADMINISTRATIVE_SYSTEMS_PATH,
              message: `${label}: ${countStatus} count must be an integer`,
            });
          }
        } else if (expectedCount !== null) {
          issues.push({
            file: ADMINISTRATIVE_SYSTEMS_PATH,
            message: `${label}: ${countStatus} count must be null`,
          });
        }

        const geometry = (level.geometry || {}) as JsonRecord;
        if (geometry.status === "available") {
          if (!Number.isInteger(geometry.featureCount)) {
            issues.push({
              file: ADMINISTRATIVE_SYSTEMS_PATH,
              message: `${label}: available geometry needs a featureCount`,
            });
          }
          if (!text(geometry.source)) {
            issues.push({
              file: ADMINISTRATIVE_SYSTEMS_PATH,
              message: `${label}: available geometry needs a source`,
            });
          }
        }

        const verification = text(level.verification);
        if (verification === "cross-checked" || verification === "official-source") {
          const hasOfficialSource = levelSources.some((sourceId) => {
            const source = sources.find((item) => item.id === sourceId);
            return source?.type === "official" || source?.type === "dataset";
          });
          if (!hasOfficialSource) {
            issues.push({
              file: ADMINISTRATIVE_SYSTEMS_PATH,
              message: `${label}: ${verification} level has no official or dataset source`,
            });
          }
        }
      }
    }
  }

  return {
    countryCount: countries.length,
    systemCount,
    levelCount,
    sourceCount: sources.length,
    issues,
  };
}

export function validateAdministrativeSystems(root: string): AdministrativeSystemsResult {
  return validateAdministrativeSystemsDocument(
    readJson(root, ADMINISTRATIVE_SYSTEMS_PATH),
    readJson(root, ADMINISTRATIVE_SYSTEMS_SCHEMA_PATH),
  );
}
