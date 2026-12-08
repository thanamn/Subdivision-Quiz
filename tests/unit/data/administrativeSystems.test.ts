import path from "node:path";
import { describe, expect, it } from "vitest";
import catalog from "../../../data/canonical/systems/catalog.json";
import schema from "../../../data/canonical/schema/administrative-systems.schema.json";
import {
  validateAdministrativeSystems,
  validateAdministrativeSystemsDocument,
} from "../../../scripts/canonical/administrativeSystems";

const root = path.resolve(__dirname, "../../..");

function cloneCatalog() {
  return JSON.parse(JSON.stringify(catalog)) as typeof catalog;
}

function firstLevel(value: ReturnType<typeof cloneCatalog>) {
  return value.countries[0].systems[0].levels[0];
}

describe("administrative systems catalog", () => {
  it("passes schema and cross-document validation", () => {
    const result = validateAdministrativeSystems(root);
    expect(result.issues, JSON.stringify(result.issues, null, 2)).toEqual([]);
    expect(result.countryCount).toBe(19);
    expect(result.systemCount).toBe(27);
    expect(result.levelCount).toBe(111);
    expect(result.sourceCount).toBe(111);
  });

  it("rejects duplicate country codes", () => {
    const value = cloneCatalog();
    value.countries[1].code = value.countries[0].code;
    const result = validateAdministrativeSystemsDocument(value, schema);
    expect(result.issues.map((issue) => issue.message)).toContain(
      `duplicate country code: ${value.countries[0].code}`,
    );
  });

  it("rejects a default level that does not resolve", () => {
    const value = cloneCatalog();
    value.countries[0].defaultLevelId = "missing/level";
    const result = validateAdministrativeSystemsDocument(value, schema);
    expect(result.issues.map((issue) => issue.message)).toContain(
      `${value.countries[0].code}: defaultLevelId does not resolve (missing/level)`,
    );
  });

  it("rejects a source reference that does not exist", () => {
    const value = cloneCatalog();
    firstLevel(value).sources = ["missing-source"];
    const result = validateAdministrativeSystemsDocument(value, schema);
    expect(result.issues.map((issue) => issue.message)).toContain(
      `${value.countries[0].code}/${value.countries[0].systems[0].id}/${firstLevel(value).id}: source missing-source does not exist`,
    );
  });

  it("rejects a cross-checked level without an official source", () => {
    const value = cloneCatalog();
    const level = value.countries[0].systems[0].levels.find(
      (item) => item.verification === "wikipedia-only",
    );
    expect(level).toBeDefined();
    level!.verification = "cross-checked";
    const result = validateAdministrativeSystemsDocument(value, schema);
    expect(result.issues.map((issue) => issue.message)).toContain(
      `${value.countries[0].code}/${value.countries[0].systems[0].id}/${level!.id}: cross-checked level has no official or dataset source`,
    );
  });

  it("rejects an unknown count that is not null", () => {
    const value = cloneCatalog();
    firstLevel(value).countStatus = "varies";
    firstLevel(value).expectedCount = 5;
    const result = validateAdministrativeSystemsDocument(value, schema);
    expect(result.issues.map((issue) => issue.message)).toContain(
      `${value.countries[0].code}/${value.countries[0].systems[0].id}/${firstLevel(value).id}: varies count must be null`,
    );
  });
});
