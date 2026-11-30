import { geoCentroid } from "d3-geo";
import { describe, expect, it } from "vitest";
import bakeoff from "../../../data/canonical/extracts/overture-2026-10-21.0.json";
import geometrySnapshot from "../../../data/canonical/geometry/IDN.overture-balanced.topo.json";
import identityRegistry from "../../../data/canonical/identities/indonesia.json";
import legacySnapshot from "../../../data/canonical/legacy/IDN.natural-earth.json";
import release from "../../../data/canonical/releases/2026-10-21.0.json";
import canonicalIndonesia from "../../../data/canonical/records/indonesia.json";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import { buildNameIndex } from "../../../src/geo/nameIndex";
import { normalizeGuess } from "../../../src/geo/normalization";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import { buildReplacementSlice } from "../../../scripts/canonical/pipeline/replacement";
import { REPLACEMENT_JOBS } from "../../../scripts/canonical/pipeline/replacements";
import type { LegacySnapshot } from "../../../scripts/canonical/pipeline/replacement";
import type {
  IdentityRegistry,
  OvertureBakeoff,
  ReleasePin,
  RuntimeTopology,
} from "../../../scripts/canonical/pipeline/types";
import type { TopologyLike } from "../../../scripts/canonical/pipeline/geometry";

const runtime = loadAdmin1Topology(topology, countryRegions);
const indonesia = runtime.filter((feature) => feature.properties.countryCode === "IDN");
const legacy = (legacySnapshot as unknown as LegacySnapshot).features;
const INDONESIA = REPLACEMENT_JOBS.find((job) => job.slug === "indonesia")!.config;
const NEW_PROVINCES = ["ID-KU", "ID-PD", "ID-PE", "ID-PS", "ID-PT"];

function rebuild() {
  return buildReplacementSlice({
    config: INDONESIA,
    topology: topology as unknown as RuntimeTopology,
    countryRegions,
    bakeoff: bakeoff as unknown as OvertureBakeoff,
    release: release as unknown as ReleasePin,
    identityRegistry: identityRegistry as unknown as IdentityRegistry,
    geometrySnapshot: geometrySnapshot as unknown as TopologyLike,
    legacySnapshot: legacySnapshot as unknown as LegacySnapshot,
  });
}

describe("Indonesia replacement slice", () => {
  it("stores 38 current provinces under project-owned identities", () => {
    expect(canonicalIndonesia.databaseLicense).toBe("ODbL-1.0");
    expect(canonicalIndonesia.records).toHaveLength(38);
    expect(new Set(canonicalIndonesia.records.map((record) => record.id)).size).toBe(38);

    const withLegacyRow = canonicalIndonesia.records.filter((record) =>
      record.identifiers.some((identifier) => identifier.system === "natural-earth-adm1"),
    );
    expect(withLegacyRow).toHaveLength(33);

    const isoCodes = (record: (typeof canonicalIndonesia.records)[number]) =>
      record.identifiers
        .filter((identifier) => identifier.system === "iso-3166-2")
        .map((identifier) => identifier.value);
    expect(
      canonicalIndonesia.records
        .filter((record) => !withLegacyRow.includes(record))
        .flatMap(isoCodes)
        .sort(),
    ).toEqual(NEW_PROVINCES);

    for (const record of canonicalIndonesia.records) {
      expect(
        record.geometryReferences.some(
          (reference) =>
            reference.availability === "embedded-runtime" &&
            reference.id.startsWith("overture-division-area:"),
        ),
      ).toBe(true);
    }
  });

  it("serves the 38 current provinces at runtime", () => {
    expect(indonesia).toHaveLength(38);
    expect(new Set(indonesia.map((feature) => feature.properties.id)).size).toBe(38);
    expect(indonesia.every((feature) => feature.geometry)).toBe(true);
    expect(indonesia.every((feature) => feature.properties.canonicalId)).toBe(true);

    const names = indonesia.map((feature) => feature.properties.name);
    for (const name of [
      "North Kalimantan",
      "Southwest Papua",
      "Highland Papua",
      "South Papua",
      "Central Papua",
    ]) {
      expect(names).toContain(name);
    }
  });

  it("keeps legacy runtime IDs and display names so saved progress survives", () => {
    const byId = new Map(indonesia.map((feature) => [feature.properties.id, feature]));

    for (const row of legacy) {
      const feature = byId.get(row.adm1Code);
      expect(feature, row.adm1Code).toBeTruthy();
      expect(feature?.properties.name).toBe(row.displayName);
    }

    const created = indonesia.filter(
      (feature) => !legacy.some((row) => row.adm1Code === feature.properties.id),
    );
    expect(created).toHaveLength(5);
    expect(created.every((feature) => feature.properties.id.startsWith("IDN-OV-"))).toBe(true);
  });

  it("never loses a previously accepted answer, and accepts the new province names", () => {
    const index = buildNameIndex(indonesia);

    for (const row of legacy) {
      for (const answer of row.acceptedAnswers) {
        const matches = (index.get(normalizeGuess(answer)) || []).map(
          (feature) => feature.properties.id,
        );
        expect(matches, `${row.displayName}: ${answer}`).toContain(row.adm1Code);
      }
    }

    const namesFor = (answer: string) =>
      (index.get(normalizeGuess(answer)) || []).map((feature) => feature.properties.name);
    expect(namesFor("Papua Barat Daya")).toEqual(["Southwest Papua"]);
    expect(namesFor("Kalimantan Utara")).toEqual(["North Kalimantan"]);
    expect(namesFor("Papua Pegunungan")).toEqual(["Highland Papua"]);
    expect(namesFor("Papua Tengah")).toEqual(["Central Papua"]);
    expect(namesFor("Papua Selatan")).toEqual(["South Papua"]);
  });

  it("keeps ISO and stored codes out of the accepted answers", () => {
    const index = buildNameIndex(indonesia);

    for (const code of ["ID-PD", "PD", "ID-KU", "KU", "ID-JK", "NTT", "NTB"]) {
      expect(index.get(normalizeGuess(code)), code).toBeUndefined();
    }
  });

  it("places the new Papua provinces on the right part of the map", () => {
    const centroid = (name: string) => {
      const feature = indonesia.find((item) => item.properties.name === name);
      expect(feature, name).toBeTruthy();
      return geoCentroid(feature!);
    };

    const [highlandLon] = centroid("Highland Papua");
    const [southwestLon] = centroid("Southwest Papua");
    const [northKalimantanLon, northKalimantanLat] = centroid("North Kalimantan");
    expect(highlandLon).toBeGreaterThan(137);
    expect(highlandLon).toBeLessThan(141);
    expect(southwestLon).toBeGreaterThan(129);
    expect(southwestLon).toBeLessThan(133);
    expect(northKalimantanLon).toBeGreaterThan(115);
    expect(northKalimantanLon).toBeLessThan(118);
    expect(northKalimantanLat).toBeGreaterThan(2);
    expect(northKalimantanLat).toBeLessThan(4.5);
  });

  it("reproduces the checked-in features and reports no lost answers", () => {
    const slice = rebuild();

    expect(slice.comparison.acceptedAnswersRemoved).toEqual([]);
    expect(slice.comparison.preservedRuntimeIds).toBe(33);
    expect(slice.comparison.newUnits.map((unit) => unit.iso).sort()).toEqual(NEW_PROVINCES);
    // Arc order only repeats when every replacement runs in sequence (see
    // replacementSlices.test.ts), so compare the decoded features here.
    const geometryById = (features: typeof runtime) =>
      new Map(features.map((feature) => [feature.properties.id, feature.geometry]));
    expect(geometryById(loadAdmin1Topology(slice.topology, countryRegions))).toEqual(
      geometryById(runtime),
    );
  });

  it("leaves every other country's features exactly as they were", () => {
    const slice = rebuild();
    const before = runtime.filter((feature) => feature.properties.countryCode !== "IDN");
    const after = loadAdmin1Topology(slice.topology, countryRegions).filter(
      (feature) => feature.properties.countryCode !== "IDN",
    );

    expect(after).toHaveLength(before.length);
    expect(after.map((feature) => feature.geometry)).toEqual(
      before.map((feature) => feature.geometry),
    );
  });

  it("fails closed when a legacy row has no current province", () => {
    const retired = {
      ...(legacySnapshot as unknown as LegacySnapshot),
      features: [
        ...legacy,
        { ...legacy[0], adm1Code: "IDN-RETIRED", displayName: "Retired" },
      ],
    };

    expect(() =>
      buildReplacementSlice({
    config: INDONESIA,
        topology: topology as unknown as RuntimeTopology,
        countryRegions,
        bakeoff: bakeoff as unknown as OvertureBakeoff,
        release: release as unknown as ReleasePin,
        identityRegistry: identityRegistry as unknown as IdentityRegistry,
        geometrySnapshot: geometrySnapshot as unknown as TopologyLike,
        legacySnapshot: retired as unknown as LegacySnapshot,
      }),
    ).toThrow(/expects 38 current units/);
  });
});
