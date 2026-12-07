import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import schema from "../../../data/canonical/schema/administrative-systems.schema.json";
import catalog from "../../../data/canonical/systems/catalog.json";

const ajv = new Ajv({ allErrors: true, strict: false });
const validate = ajv.compile(schema);

function systemKey(countryCode: string, systemId: string) {
  return `${countryCode}/${systemId}`;
}

describe("administrative systems catalog", () => {
  it("matches the catalog schema", () => {
    const valid = validate(catalog);
    expect(validate.errors, JSON.stringify(validate.errors, null, 2)).toBeNull();
    expect(valid).toBe(true);
  });

  it("keeps country, system, level, and source ids unique", () => {
    const countryCodes = catalog.countries.map((country) => country.code);
    expect(new Set(countryCodes).size).toBe(countryCodes.length);

    const sourceIds = catalog.sources.map((source) => source.id);
    expect(new Set(sourceIds).size).toBe(sourceIds.length);

    for (const country of catalog.countries) {
      const systemIds = country.systems.map((system) => system.id);
      expect(new Set(systemIds).size, country.code).toBe(systemIds.length);

      for (const system of country.systems) {
        const levelIds = system.levels.map((level) => level.id);
        expect(new Set(levelIds).size, systemKey(country.code, system.id)).toBe(levelIds.length);
      }
    }
  });

  it("resolves the default level and every parent link", () => {
    for (const country of catalog.countries) {
      const systems = new Map(country.systems.map((system) => [system.id, system]));
      const [defaultSystemId, defaultLevelId] = country.defaultLevelId.split("/");
      const defaultSystem = systems.get(defaultSystemId);

      expect(defaultSystem, country.defaultLevelId).toBeDefined();
      expect(
        defaultSystem!.levels.some((level) => level.id === defaultLevelId),
        country.defaultLevelId,
      ).toBe(true);

      for (const system of country.systems) {
        for (const level of system.levels) {
          for (const parentId of level.parentLevelIds) {
            const [parentSystemId, parentLevelId] = parentId.includes("/")
              ? parentId.split("/")
              : [system.id, parentId];
            const parentSystem = systems.get(parentSystemId);
            expect(
              parentSystem?.levels.some((candidate) => candidate.id === parentLevelId),
              `${systemKey(country.code, system.id)}/${level.id} -> ${parentId}`,
            ).toBe(true);
          }
        }

        if (system.parentSystemId) {
          expect(systems.has(system.parentSystemId), systemKey(country.code, system.id)).toBe(true);
        }
      }
    }
  });

  it("only cites sources that exist in the ledger", () => {
    const sourceIds = new Set(catalog.sources.map((source) => source.id));

    for (const country of catalog.countries) {
      for (const system of country.systems) {
        for (const level of system.levels) {
          expect(level.sources.length, `${systemKey(country.code, system.id)}/${level.id}`).toBeGreaterThan(0);
          for (const sourceId of level.sources) {
            expect(sourceIds.has(sourceId), sourceId).toBe(true);
          }
        }
      }
    }
  });

  it("does not pretend an unknown count is known", () => {
    const levels = catalog.countries.flatMap((country) =>
      country.systems.flatMap((system) =>
        system.levels.map((level) => ({ country: country.code, system: system.id, level })),
      ),
    );

    for (const { country, system, level } of levels) {
      const label = `${country}/${system}/${level.id}`;
      if (level.countStatus === "reported" || level.countStatus === "estimated") {
        expect(level.expectedCount, label).not.toBeNull();
      } else {
        expect(level.expectedCount, label).toBeNull();
      }

      if (level.geometry.status === "available") {
        expect(level.geometry.featureCount, label).not.toBeNull();
        expect(level.geometry.source, label).toBeDefined();
      }
    }
  });

  it("pins every Wikipedia source to a revision", () => {
    for (const source of catalog.sources) {
      if (source.type !== "wikipedia") continue;
      expect(source.revisionId, source.id).toBeGreaterThan(0);
      expect(source.revisionTimestamp, source.id).toMatch(/^\d{4}-\d{2}-\d{2}T/);
      expect(source.url, source.id).toContain(`oldid=${source.revisionId}`);
    }
  });

  it("marks every pilot level as catalogued, not playable", () => {
    const statuses = catalog.countries.flatMap((country) =>
      country.systems.flatMap((system) => system.levels.map((level) => level.status)),
    );
    expect(new Set(statuses)).toEqual(new Set(["catalogued"]));
  });
});
