import { describe, expect, it } from "vitest";
import canonicalJapan from "../../../data/canonical/records/japan.json";
import bakeoff from "../../../data/canonical/bakeoff/overture-2026-08-19.0.json";
import overlays from "../../../data/canonical/editorial/overlays.json";
import identityRegistry from "../../../data/canonical/identities/japan.json";
import release from "../../../data/canonical/overture-release.json";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import { buildNameIndex } from "../../../src/geo/nameIndex";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import {
  buildJapanVerticalSlice,
  stripCanonicalRuntimeMetadata,
} from "../../../scripts/canonical/pipeline/japan";
import type { RuntimeTopology } from "../../../scripts/canonical/pipeline/types";

function japanFeatures(value: unknown) {
  return loadAdmin1Topology(value, countryRegions).filter(
    (feature) => feature.properties.countryCode === "JPN",
  );
}

describe("Japan canonical production slice", () => {
  it("retains 47 stable project records with complete source crosswalks", () => {
    expect(canonicalJapan.databaseLicense).toBe("ODbL-1.0");
    expect(canonicalJapan.databaseLicenseUrl).toBe(
      "https://opendatacommons.org/licenses/odbl/1-0/",
    );
    expect(canonicalJapan.records).toHaveLength(47);

    const isoCodes = new Set<string>();
    const overtureIds = new Set<string>();
    for (const record of canonicalJapan.records) {
      const iso = record.identifiers.find(
        (identifier) => identifier.system === "iso-3166-2",
      )?.value;
      const overture = record.identifiers.find(
        (identifier) => identifier.system === "overture-gers",
      )?.value;

      expect(iso).toMatch(/^JP-\d{2}$/);
      expect(record.id).toBe(`sq-subdivision-${iso?.toLowerCase()}`);
      expect(overture).toBeTruthy();
      expect(
        record.geometryReferences.some(
          (reference) =>
            reference.variant === "legacy" &&
            reference.availability === "embedded-runtime",
        ),
      ).toBe(true);
      expect(
        record.geometryReferences.some(
          (reference) =>
            reference.variant !== "legacy" &&
            reference.availability === "reference-only",
        ),
      ).toBe(true);

      if (iso) isoCodes.add(iso);
      if (overture) overtureIds.add(overture);
    }

    expect(isoCodes.size).toBe(47);
    expect(overtureIds.size).toBe(47);

    const hokkaido = canonicalJapan.records.find(
      (record) => record.id === "sq-subdivision-jp-01",
    );
    expect(
      hokkaido?.identifiers.find(
        (identifier) => identifier.system === "wikidata",
      )?.value,
    ).toBe("Q1037393");
    expect(
      hokkaido?.identifiers.some(
        (identifier) =>
          identifier.system === "wikidata" && identifier.value === "Q35581",
      ),
    ).toBe(false);
  });

  it("preserves runtime IDs, prompts, answers, and geometry while using typed names", () => {
    const migrated = japanFeatures(topology);
    const legacy = japanFeatures(
      stripCanonicalRuntimeMetadata(topology as unknown as RuntimeTopology),
    );
    const migratedByCode = new Map(
      migrated.map((feature) => [feature.properties.code, feature]),
    );

    expect(migrated).toHaveLength(47);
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

    const hokkaido = migratedByCode.get("JP-01");
    expect(hokkaido?.properties).toMatchObject({
      id: "JPN-1847",
      canonicalId: "sq-subdivision-jp-01",
      canonicalSourceRelease: "2026-08-19.0",
      canonicalWikidataId: "Q1037393",
    });
    expect(hokkaido?.properties.overtureId).toBeTruthy();
    expect(hokkaido?.properties.nameCandidates?.length).toBeGreaterThan(0);

    const typedIndex = buildNameIndex(hokkaido ? [hokkaido] : []);
    expect(typedIndex.get("hokkaido")?.[0].properties.code).toBe("JP-01");
    expect(typedIndex.has("jp 01")).toBe(false);
    expect(typedIndex.has("hk")).toBe(false);

    const explicitPolicyFeature = structuredClone(hokkaido);
    if (!explicitPolicyFeature) throw new Error("Missing Hokkaido test feature");
    explicitPolicyFeature.properties.nameCandidates = [
      {
        value: "Hokkaidō",
        language: "en",
        script: "Latn",
        kind: "canonical",
        acceptedAsAnswer: true,
        displayEligible: true,
      },
      {
        value: "HK",
        kind: "postal-code",
        acceptedAsAnswer: false,
        displayEligible: false,
      },
    ];
    explicitPolicyFeature.properties.aliases = ["Hokkaidō", "HK"];
    const explicitPolicyIndex = buildNameIndex([explicitPolicyFeature]);
    expect(explicitPolicyIndex.has("hokkaido")).toBe(true);
    expect(explicitPolicyIndex.has("hk")).toBe(false);
  });

  it("reapplies the Hokkaido identity overlay and fails if it is removed", () => {
    const inputs = {
      topology: topology as unknown as RuntimeTopology,
      countryRegions,
      bakeoff,
      release,
      overlays,
      identityRegistry,
    };
    const rebuilt = buildJapanVerticalSlice(inputs);
    const hokkaido = rebuilt.canonicalDocument.records.find(
      (record) => record.id === "sq-subdivision-jp-01",
    );
    expect(
      hokkaido?.identifiers.find(
        (identifier) => identifier.system === "wikidata",
      )?.value,
    ).toBe("Q1037393");
    expect(rebuilt.comparison.wikidataCorrections).toEqual([
      {
        code: "JP-01",
        legacy: "Q35581",
        canonical: "Q1037393",
        decisionId: "editorial-jp-hokkaido-wikidata-v1",
      },
    ]);

    expect(() =>
      buildJapanVerticalSlice({
        ...inputs,
        overlays: {
          ...overlays,
          decisions: overlays.decisions.filter(
            (decision) => decision.id !== "editorial-jp-hokkaido-wikidata-v1",
          ),
        },
      }),
    ).toThrow("unresolved Wikidata conflict Q35581 / Q1037393");

    const refreshedBakeoff = structuredClone(bakeoff);
    const refreshedHokkaido = refreshedBakeoff.jurisdictions
      .find((jurisdiction) => jurisdiction.id === "japan")
      ?.divisions.find((division) => division.region === "JP-01");
    if (!refreshedHokkaido) throw new Error("Missing refreshed Hokkaido fixture");
    refreshedHokkaido.overtureId = "replacement-upstream-id";
    const refreshed = buildJapanVerticalSlice({
      ...inputs,
      bakeoff: refreshedBakeoff,
    });
    const refreshedRecord = refreshed.canonicalDocument.records.find(
      (record) => record.id === "sq-subdivision-jp-01",
    );
    expect(refreshedRecord?.id).toBe("sq-subdivision-jp-01");
    expect(
      refreshedRecord?.identifiers.find(
        (identifier) => identifier.system === "overture-gers",
      )?.value,
    ).toBe("replacement-upstream-id");
  });
});
