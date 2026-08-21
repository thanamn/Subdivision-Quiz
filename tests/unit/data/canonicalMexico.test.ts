import { describe, expect, it } from "vitest";
import canonicalMexico from "../../../data/canonical/records/mexico.json";
import bakeoff from "../../../data/canonical/bakeoff/overture-2026-08-19.0.json";
import overlays from "../../../data/canonical/editorial/overlays.json";
import identityRegistry from "../../../data/canonical/identities/mexico.json";
import release from "../../../data/canonical/overture-release.json";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import { buildNameIndex } from "../../../src/geo/nameIndex";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import { stripCanonicalRuntimeMetadata } from "../../../scripts/canonical/pipeline/country";
import { buildMexicoVerticalSlice } from "../../../scripts/canonical/pipeline/mexico";
import type { RuntimeTopology } from "../../../scripts/canonical/pipeline/types";

function mexicoFeatures(value: unknown) {
  return loadAdmin1Topology(value, countryRegions).filter(
    (feature) => feature.properties.countryCode === "MEX",
  );
}

describe("Mexico canonical production slice", () => {
  it("retains 32 project identities and an explicit Mexico City crosswalk", () => {
    expect(canonicalMexico.databaseLicense).toBe("ODbL-1.0");
    expect(canonicalMexico.records).toHaveLength(32);
    expect(new Set(canonicalMexico.records.map((record) => record.id)).size).toBe(32);

    for (const record of canonicalMexico.records) {
      expect(
        record.identifiers.some(
          (identifier) => identifier.system === "overture-gers",
        ),
      ).toBe(true);
      expect(
        record.geometryReferences.some(
          (reference) =>
            reference.variant === "legacy" &&
            reference.availability === "embedded-runtime",
        ),
      ).toBe(true);
    }

    const mexicoCity = canonicalMexico.records.find(
      (record) => record.id === "sq-subdivision-mx-cmx",
    );
    const isoCodes = mexicoCity?.identifiers
      .filter((identifier) => identifier.system === "iso-3166-2")
      .map((identifier) => identifier.value);
    expect(isoCodes).toEqual(["MX-CMX", "MX-DIF"]);
    expect(mexicoCity?.codes?.postal?.map((code) => code.value)).toContain("DF");

    const editorialCdmx = mexicoCity?.names.find(
      (name) =>
        name.value === "CDMX" &&
        name.kind === "abbreviation" &&
        name.editorialDecision?.decision === "accept",
    );
    expect(editorialCdmx?.acceptedAsAnswer).toBe(true);
    for (const code of ["MX-CMX", "CMX", "DF"]) {
      expect(
        mexicoCity?.names.some(
          (name) => name.value === code && name.acceptedAsAnswer,
        ),
      ).toBe(false);
    }
  });

  it("preserves prompts, accepted answers, runtime IDs, and geometry", () => {
    const migrated = mexicoFeatures(topology);
    const legacy = mexicoFeatures(
      stripCanonicalRuntimeMetadata(topology as unknown as RuntimeTopology),
    );
    expect(migrated).toHaveLength(32);
    expect(
      migrated.map((feature) => ({
        code: feature.properties.code,
        id: feature.properties.id,
        name: feature.properties.name,
      })),
    ).toEqual(
      legacy.map((feature) => ({
        code: feature.properties.code,
        id: feature.properties.id,
        name: feature.properties.name,
      })),
    );
    expect([...buildNameIndex(migrated).keys()].sort()).toEqual(
      [...buildNameIndex(legacy).keys()].sort(),
    );

    const mexicoCity = migrated.find(
      (feature) => feature.properties.id === "MEX-2727",
    );
    expect(mexicoCity?.properties).toMatchObject({
      name: "Mexico City",
      code: "MX-DIF",
      canonicalId: "sq-subdivision-mx-cmx",
      canonicalSourceRelease: "2026-08-19.0",
      canonicalWikidataId: "Q1489",
    });
    const nameIndex = buildNameIndex(mexicoCity ? [mexicoCity] : []);
    expect(nameIndex.has("cdmx")).toBe(true);
    expect(nameIndex.has("mx cmx")).toBe(false);
    expect(nameIndex.has("cmx")).toBe(false);
    expect(nameIndex.has("df")).toBe(false);
  });

  it("reapplies the editorial overlay and survives an upstream ID change", () => {
    const inputs = {
      topology: topology as unknown as RuntimeTopology,
      countryRegions,
      bakeoff,
      release,
      overlays,
      identityRegistry,
    };
    const rebuilt = buildMexicoVerticalSlice(inputs);
    expect(rebuilt.comparison.identityCrosswalks).toContainEqual({
      projectId: "sq-subdivision-mx-cmx",
      legacyCode: "MX-DIF",
      currentCode: "MX-CMX",
      matchedBy: "wikidata",
    });
    expect(rebuilt.comparison.editorialNameDecisionCount).toBe(4);

    expect(() =>
      buildMexicoVerticalSlice({
        ...inputs,
        overlays: {
          ...overlays,
          decisions: overlays.decisions.filter(
            (decision) =>
              decision.id !== "editorial-mx-cdmx-answer-policy-v1",
          ),
        },
      }),
    ).toThrow(
      "Mexico migration requires editorial decision editorial-mx-cdmx-answer-policy-v1",
    );

    const refreshedBakeoff = structuredClone(bakeoff);
    const refreshedMexicoCity = refreshedBakeoff.jurisdictions
      .find((jurisdiction) => jurisdiction.id === "mexico")
      ?.divisions.find((division) => division.region === "MX-CMX");
    if (!refreshedMexicoCity) {
      throw new Error("Missing refreshed Mexico City fixture");
    }
    refreshedMexicoCity.overtureId = "replacement-upstream-id";
    const refreshed = buildMexicoVerticalSlice({
      ...inputs,
      bakeoff: refreshedBakeoff,
    });
    const refreshedRecord = refreshed.canonicalDocument.records.find(
      (record) => record.id === "sq-subdivision-mx-cmx",
    );
    expect(refreshedRecord?.id).toBe("sq-subdivision-mx-cmx");
    expect(
      refreshedRecord?.identifiers.find(
        (identifier) => identifier.system === "overture-gers",
      )?.value,
    ).toBe("replacement-upstream-id");
  });
});
