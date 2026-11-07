import { readFileSync } from "node:fs";
import path from "node:path";
import { geoArea, geoCentroid } from "d3-geo";
import { describe, expect, it } from "vitest";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import { DISPLAY_NAME_OVERRIDES } from "../../../src/geo/overrides/displayNames";
import { removeEnglishTypeWords } from "../../../src/geo/aliases";
import { buildNameIndex } from "../../../src/geo/nameIndex";
import { normalizeGuess } from "../../../src/geo/normalization";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import { buildReplacementSlice } from "../../../scripts/canonical/pipeline/replacement";
import type { LegacySnapshot, Supplement } from "../../../scripts/canonical/pipeline/replacement";
import { REPLACEMENT_JOBS } from "../../../scripts/canonical/pipeline/replacements";
import type { TopologyLike } from "../../../scripts/canonical/pipeline/geometry";
import type {
  IdentityRegistry,
  OvertureBakeoff,
  ReleasePin,
  RuntimeTopology,
} from "../../../scripts/canonical/pipeline/types";

const root = path.resolve(__dirname, "../../..");
const read = <T>(relativePath: string) =>
  JSON.parse(readFileSync(path.join(root, relativePath), "utf8")) as T;

const runtime = loadAdmin1Topology(topology, countryRegions);

function featuresFor(code: string) {
  return runtime.filter((feature) => feature.properties.countryCode === code);
}

function namesFor(code: string, answer: string) {
  return (buildNameIndex(featuresFor(code)).get(normalizeGuess(answer)) || []).map(
    (feature) => feature.properties.name,
  );
}

/**
 * Rebuilding every country in sequence is far too slow once most countries are
 * replaced, so the replay checks a spread of jobs (every Nth plus the last two)
 * each against the checked-in topology. `npm run data:canonical` itself replays
 * every job, and these samples fail if the checked-in output drifts from it.
 */
const SAMPLE_STRIDE = Math.max(1, Math.ceil(REPLACEMENT_JOBS.length / 12));
const SAMPLED_JOBS = REPLACEMENT_JOBS.filter(
  (_, index) => index % SAMPLE_STRIDE === 0 || index >= REPLACEMENT_JOBS.length - 2,
);

function replay(job: (typeof REPLACEMENT_JOBS)[number]) {
  return buildReplacementSlice({
    config: job.config,
    topology: topology as unknown as RuntimeTopology,
    countryRegions,
    bakeoff: read<OvertureBakeoff>(job.extractPath),
    release: read<ReleasePin>(job.releasePath),
    identityRegistry: read<IdentityRegistry>(job.identityPath),
    // the checked-in world topology embeds the coarser world tier
    geometrySnapshot: read<TopologyLike>(job.worldGeometryPath),
    legacySnapshot: read<LegacySnapshot>(job.legacyPath),
    supplement: job.supplementPath ? read<Supplement>(job.supplementPath) : undefined,
  });
}

describe.each(REPLACEMENT_JOBS.map((job) => [job.config.label, job] as const))(
  "%s replacement slice",
  (_label, job) => {
    const { config } = job;
    const features = featuresFor(config.legacyCountryCode);
    const identities = read<IdentityRegistry>(job.identityPath);
    const legacy = read<LegacySnapshot>(job.legacyPath).features;
    const records = read<{ records: Array<{ id: string }> }>(job.recordsPath).records;
    const retired = new Set((identities.retiredLegacyRows || []).map((row) => row.adm1Code));

    it("serves exactly the current units under project-owned identities", () => {
      expect(records).toHaveLength(config.expectedCount);
      expect(new Set(records.map((record) => record.id)).size).toBe(config.expectedCount);
      expect(features).toHaveLength(config.expectedCount);
      expect(new Set(features.map((feature) => feature.properties.id)).size).toBe(
        config.expectedCount,
      );
      expect(features.every((feature) => feature.geometry)).toBe(true);
      expect(features.every((feature) => feature.properties.canonicalId)).toBe(true);
    });

    it("has no inverted rings (a ring wound the wrong way fills the whole map)", () => {
      for (const feature of features) {
        // no first-level division covers more than a hemisphere
        expect(geoArea(feature), feature.properties.id).toBeLessThan(2 * Math.PI);
      }
    });

    it("accounts for every legacy row, keeping runtime IDs for surviving units", () => {
      const ids = new Set(features.map((feature) => feature.properties.id));

      expect(legacy).toHaveLength(config.expectedLegacyCount);
      for (const row of legacy) {
        if (retired.has(row.adm1Code)) {
          expect(ids.has(row.adm1Code), row.adm1Code).toBe(false);
        } else {
          expect(ids.has(row.adm1Code), row.adm1Code).toBe(true);
        }
      }
      expect(features.length - (legacy.length - retired.size)).toBe(
        features.filter((feature) =>
          feature.properties.id.startsWith(`${config.runtimeIdPrefix}-`),
        ).length,
      );
    });

    it("never loses a previously accepted answer for a surviving unit", () => {
      const index = buildNameIndex(features);

      for (const row of legacy.filter((item) => !retired.has(item.adm1Code))) {
        for (const answer of row.acceptedAnswers) {
          // Natural Earth lists the country's own name as an alias of some regions
          // ("Mozambique" for Nampula); the replacement deliberately drops those.
          const effectiveDisplay = DISPLAY_NAME_OVERRIDES[row.adm1Code] || row.displayName;
          if (
            normalizeGuess(answer) === normalizeGuess(config.countryName) &&
            normalizeGuess(effectiveDisplay) !== normalizeGuess(config.countryName)
          ) {
            continue;
          }
          const ids = (index.get(normalizeGuess(answer)) || []).map(
            (feature) => feature.properties.id,
          );
          expect(ids, `${row.displayName}: ${answer}`).toContain(row.adm1Code);
        }
      }
    });

    it("never accepts ISO or stored codes as answers", () => {
      const index = buildNameIndex(features);
      const isoCodes = features.map((feature) => feature.properties.code || "");

      for (const code of isoCodes) {
        const tail = code.slice(code.lastIndexOf("-") + 1);
        expect(index.get(normalizeGuess(code)), code).toBeUndefined();
        if (tail.length > 1) {
          // a code tail that is also the unit's real name ("YAP" for Yap) is a name, not a code
          const matches = (index.get(normalizeGuess(tail)) || []).filter(
            (feature) =>
              feature.properties.code === code &&
              removeEnglishTypeWords(feature.properties.name) !== normalizeGuess(tail),
          );
          expect(matches, tail).toEqual([]);
        }
      }
    });
  },
);

describe("replacement chain", () => {
  it.each(SAMPLED_JOBS.map((job) => [job.config.label, job] as const))(
    "replays %s from the checked-in topology without changing it or losing answers",
    (_label, job) => {
      const code = job.config.legacyCountryCode;
      const slice = replay(job);
      const replayed = loadAdmin1Topology(slice.topology, countryRegions);
      const before = new Map(featuresFor(code).map((feature) => [feature.properties.id, feature]));
      const after = replayed.filter((feature) => feature.properties.countryCode === code);

      expect(after).toHaveLength(before.size);
      for (const feature of after) {
        expect(feature.geometry, feature.properties.id).toEqual(
          before.get(feature.properties.id)?.geometry,
        );
      }
      expect(slice.comparison.acceptedAnswersRemoved).toEqual([]);

      // every other country keeps exactly its geometry
      const others = (features: typeof runtime) =>
        features
          .filter((feature) => feature.properties.countryCode !== code)
          .map((feature) => feature.geometry);
      expect(others(replayed)).toEqual(others(runtime));
    },
    60_000,
  );
});

describe("Kazakhstan", () => {
  it("has the 17 regions plus Astana, Almaty and Shymkent", () => {
    const names = featuresFor("KAZ").map((feature) => feature.properties.name);

    for (const name of ["Abai", "Zhetisu", "Ulytau", "Shymkent", "Astana", "Almaty City", "Almaty Region"]) {
      expect(names, name).toContain(name);
    }
    expect(names).not.toContain("Nur-Sultan");
    expect(featuresFor("KAZ")).toHaveLength(20);
  });

  it("keeps old and alternative spellings playable", () => {
    expect(namesFor("KAZ", "Nur-Sultan")).toEqual(["Astana"]);
    expect(namesFor("KAZ", "Jetisu")).toEqual(["Zhetisu"]);
    expect(namesFor("KAZ", "Kyzyl Orda")).toEqual(["Kyzylorda"]);
    expect(namesFor("KAZ", "Almaty").sort()).toEqual(["Almaty City", "Almaty Region"]);
  });

  it("places the new units where they belong", () => {
    const centroid = (name: string) =>
      geoCentroid(featuresFor("KAZ").find((feature) => feature.properties.name === name)!);
    const [astanaLon, astanaLat] = centroid("Astana");
    const [shymkentLon, shymkentLat] = centroid("Shymkent");
    const [abaiLon] = centroid("Abai");

    expect(astanaLon).toBeGreaterThan(70.5);
    expect(astanaLon).toBeLessThan(72.5);
    expect(astanaLat).toBeGreaterThan(50.5);
    expect(astanaLat).toBeLessThan(52);
    expect(shymkentLon).toBeGreaterThan(69);
    expect(shymkentLon).toBeLessThan(70.5);
    expect(shymkentLat).toBeGreaterThan(41.9);
    expect(shymkentLat).toBeLessThan(42.7);
    expect(abaiLon).toBeGreaterThan(78);
  });
});

describe("Nepal", () => {
  it("is the seven provinces, not the old zones", () => {
    const names = featuresFor("NPL").map((feature) => feature.properties.name).sort();

    expect(names).toEqual([
      "Bagmati",
      "Gandaki",
      "Karnali",
      "Koshi",
      "Lumbini",
      "Madhesh",
      "Sudurpashchim",
    ]);
    expect(namesFor("NPL", "Karnali Zone")).toEqual([]);
  });

  it("accepts the full and the former provincial names", () => {
    expect(namesFor("NPL", "Koshi Province")).toEqual(["Koshi"]);
    expect(namesFor("NPL", "Province No. 1")).toEqual(["Koshi"]);
    expect(namesFor("NPL", "Sudurpashchim Province")).toEqual(["Sudurpashchim"]);
  });
});

describe("Myanmar", () => {
  it("adds the Naypyidaw Union Territory to the 14 existing units", () => {
    const names = featuresFor("MMR").map((feature) => feature.properties.name);

    expect(names).toHaveLength(15);
    expect(names).toContain("Naypyidaw");
    expect(namesFor("MMR", "Nay Pyi Taw")).toEqual(["Naypyidaw"]);
    expect(
      featuresFor("MMR").find((feature) => feature.properties.name === "Naypyidaw")?.properties
        .typeEn,
    ).toBe("Union Territory");
  });
});

describe("Latvia", () => {
  it("has the 42 current municipalities and state cities", () => {
    const names = featuresFor("LVA").map((feature) => feature.properties.name);

    expect(names).toHaveLength(42);
    for (const name of ["Aizkraukle Municipality", "Valmiera Municipality", "Daugavpils", "Riga", "Jelgava", "Jelgava Municipality"]) {
      expect(names, name).toContain(name);
    }
  });

  it("no longer serves local authorities the 2021 reform abolished", () => {
    expect(namesFor("LVA", "Aloja")).toEqual([]);
    expect(namesFor("LVA", "Valmiera Municipality")).toEqual(["Valmiera Municipality"]);
  });
});

describe("Norway", () => {
  it("has the 15 counties in force since 2024", () => {
    const names = featuresFor("NOR").map((feature) => feature.properties.name);

    expect(names).toHaveLength(15);
    for (const name of ["Akershus", "Buskerud", "Finnmark", "Troms", "Telemark", "Vestfold", "Østfold"]) {
      expect(names, name).toContain(name);
    }
    expect(namesFor("NOR", "Troms og Finnmark")).toEqual([]);
    expect(namesFor("NOR", "Viken")).toEqual([]);
    expect(namesFor("NOR", "Sør-Trøndelag")).toEqual([]);
  });
});

describe("Philippines", () => {
  it("has 82 provinces plus the National Capital Region", () => {
    const features = featuresFor("PHL");
    const provinces = features.filter((feature) => feature.properties.typeEn === "Province");

    expect(features).toHaveLength(83);
    expect(provinces).toHaveLength(82);
    expect(features.map((feature) => feature.properties.name)).toContain("Metro Manila");
  });

  it("splits Maguindanao and drops independent cities", () => {
    expect(namesFor("PHL", "Maguindanao del Norte")).toEqual(["Maguindanao del Norte"]);
    expect(namesFor("PHL", "Maguindanao del Sur")).toEqual(["Maguindanao del Sur"]);
    expect(namesFor("PHL", "Maguindanao")).toEqual([]);
    expect(namesFor("PHL", "Davao City")).toEqual([]);
    expect(namesFor("PHL", "NCR")).toEqual(["Metro Manila"]);
  });
});

describe("North Macedonia", () => {
  it("has the 80 municipalities, including the ten that make up Skopje", () => {
    const names = featuresFor("MKD").map((feature) => feature.properties.name);

    expect(names).toHaveLength(80);
    for (const name of ["Ohrid", "Aerodrom", "Gazi Baba", "Centar"]) {
      expect(names, name).toContain(name);
    }
  });
});
