import { INDONESIA_REPLACEMENT_CONFIG } from "./indonesia";
import type { ReplacementConfig } from "./replacement";

/**
 * Countries whose Natural Earth rows are replaced by current units. Each job
 * names the retained inputs it is built from, so rebuilding never needs the
 * network or the (expiring) public Overture release.
 */
export type ReplacementJob = {
  config: ReplacementConfig;
  /** Lower-case file slug shared by the identity registry, records and report. */
  slug: string;
  releasePath: string;
  extractPath: string;
  geometryPath: string;
  legacyPath: string;
  identityPath: string;
  recordsPath: string;
  reportPath: string;
  supplementPath?: string;
};

/** Geometry tier embedded in the runtime topology (see extract_replacement_geometry.py). */
export const GEOMETRY_TIER = process.env.GEOMETRY_TIER || "overture-detail";

export const REPLACEMENT_RELEASE_PATH = "data/canonical/releases/2026-10-21.0.json";
export const REPLACEMENT_EXTRACT_PATH = "data/canonical/extracts/overture-2026-10-21.0.json";
export const REPLACEMENT_CONFIG_PATH =
  "data/canonical/bakeoff/replacement-config-2026-10-21.0.json";

function job(config: ReplacementConfig, slug: string, supplement = false): ReplacementJob {
  const adm0 = config.legacyCountryCode;
  return {
    config,
    slug,
    releasePath: REPLACEMENT_RELEASE_PATH,
    extractPath: REPLACEMENT_EXTRACT_PATH,
    geometryPath: `data/canonical/geometry/${adm0}.${GEOMETRY_TIER}.topo.json`,
    legacyPath: `data/canonical/legacy/${adm0}.natural-earth.json`,
    identityPath: `data/canonical/identities/${slug}.json`,
    recordsPath: `data/canonical/records/${slug}.json`,
    reportPath: `docs/data-foundation/${slug}-replacement-slice.md`,
    ...(supplement ? { supplementPath: `data/canonical/supplements/${adm0}.editorial.json` } : {}),
  };
}

const COMMON = {
  runtimeIdPrefix: "",
  defaultTypeEn: "Region",
};

export const KAZAKHSTAN_REPLACEMENT_CONFIG: ReplacementConfig = {
  ...COMMON,
  id: "kazakhstan",
  label: "Kazakhstan",
  unitLabel: "regions and cities",
  legacyCountryCode: "KAZ",
  countryCode: "KZ",
  countryName: "Kazakhstan",
  expectedCount: 20,
  expectedLegacyCount: 16,
  localLanguages: ["kk"],
  geographicRegions: ["geo-central-asia"],
  quizCollections: ["quiz-kazakhstan-regions"],
  runtimeIdPrefix: "KAZ-OV",
  reviewReason:
    "Kazakhstan replacement slice: Natural Earth predates the 2022 creation of Abai, Jetisu and Ulytau and the city status of Shymkent, so the 20 current units come from Overture. The 16 surviving units keep their legacy runtime IDs.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the 20 current regions and cities",
};

export const NEPAL_REPLACEMENT_CONFIG: ReplacementConfig = {
  ...COMMON,
  id: "nepal",
  label: "Nepal",
  unitLabel: "provinces",
  legacyCountryCode: "NPL",
  countryCode: "NP",
  countryName: "Nepal",
  expectedCount: 7,
  expectedLegacyCount: 14,
  localLanguages: ["ne"],
  geographicRegions: ["geo-south-asia"],
  quizCollections: ["quiz-nepal-provinces"],
  defaultTypeEn: "Province",
  runtimeIdPrefix: "NPL-OV",
  reviewReason:
    "Nepal replacement slice: Natural Earth still uses the pre-2015 zone model, so the seven current provinces come from Overture. All 14 legacy rows are retired because no zone corresponds to a province, which means saved Nepal progress cannot carry over.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the seven current provinces",
};

export const MYANMAR_REPLACEMENT_CONFIG: ReplacementConfig = {
  ...COMMON,
  id: "myanmar",
  label: "Myanmar",
  unitLabel: "states, regions and the union territory",
  legacyCountryCode: "MMR",
  countryCode: "MM",
  countryName: "Myanmar",
  expectedCount: 15,
  expectedLegacyCount: 14,
  localLanguages: ["my"],
  geographicRegions: ["geo-southeast-asia"],
  quizCollections: ["quiz-myanmar-states-and-regions"],
  runtimeIdPrefix: "MMR-OV",
  reviewReason:
    "Myanmar replacement slice: Natural Earth lacks the Naypyidaw Union Territory, so the 15 current first-level units come from Overture. The 14 existing units keep their legacy runtime IDs.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the 15 current first-level units",
};

export const LATVIA_REPLACEMENT_CONFIG: ReplacementConfig = {
  ...COMMON,
  id: "latvia",
  label: "Latvia",
  unitLabel: "municipalities and state cities",
  legacyCountryCode: "LVA",
  countryCode: "LV",
  countryName: "Latvia",
  expectedCount: 42,
  expectedLegacyCount: 119,
  localLanguages: ["lv"],
  geographicRegions: ["geo-northern-europe"],
  quizCollections: ["quiz-latvia-municipalities"],
  defaultTypeEn: "Municipality",
  preferSourceDisplayName: true,
  runtimeIdPrefix: "LVA-OV",
  reviewReason:
    "Latvia replacement slice: Natural Earth still has the 119 local authorities that the 2021 reform replaced, so the 42 current units (35 municipalities and 7 state cities) come from Overture. The seven state cities keep their legacy runtime IDs; the other legacy rows are retired.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the 42 current municipalities and state cities",
};

export const NORWAY_REPLACEMENT_CONFIG: ReplacementConfig = {
  ...COMMON,
  id: "norway",
  label: "Norway",
  unitLabel: "counties",
  legacyCountryCode: "NOR",
  countryCode: "NO",
  countryName: "Norway",
  expectedCount: 15,
  expectedLegacyCount: 21,
  localLanguages: ["nb"],
  geographicRegions: ["geo-northern-europe"],
  quizCollections: ["quiz-norway-counties"],
  defaultTypeEn: "County",
  runtimeIdPrefix: "NOR-OV",
  reviewReason:
    "Norway replacement slice: Natural Earth predates the 2018 county mergers and the 2024 reversal, so the 15 current counties come from Overture. Counties that kept their name and Wikidata identity keep their legacy runtime IDs.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the 15 current counties",
};

export const PHILIPPINES_REPLACEMENT_CONFIG: ReplacementConfig = {
  ...COMMON,
  id: "philippines",
  label: "Philippines",
  unitLabel: "provinces and the National Capital Region",
  legacyCountryCode: "PHL",
  countryCode: "PH",
  countryName: "Philippines",
  expectedCount: 83,
  expectedLegacyCount: 118,
  localLanguages: ["tl"],
  geographicRegions: ["geo-southeast-asia"],
  quizCollections: ["quiz-philippines-provinces"],
  defaultTypeEn: "Province",
  preferSourceType: true,
  runtimeIdPrefix: "PHL-OV",
  reviewReason:
    "Philippines replacement slice: Natural Earth mixes provinces with 37 independent and highly urbanized cities and still has the old Maguindanao, so the 82 current provinces plus the province-less National Capital Region come from Overture. Cities are retired because their territory lies inside the province geometry.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the 82 provinces and the National Capital Region",
};

export const NORTH_MACEDONIA_REPLACEMENT_CONFIG: ReplacementConfig = {
  ...COMMON,
  id: "north-macedonia",
  label: "North Macedonia",
  unitLabel: "municipalities",
  legacyCountryCode: "MKD",
  countryCode: "MK",
  countryName: "North Macedonia",
  expectedCount: 80,
  expectedLegacyCount: 84,
  localLanguages: ["mk"],
  geographicRegions: ["geo-southeast-europe"],
  quizCollections: ["quiz-north-macedonia-municipalities"],
  defaultTypeEn: "Municipality",
  displayNameStripPrefixes: ["Municipality of "],
  runtimeIdPrefix: "MKD-OV",
  reviewReason:
    "North Macedonia replacement slice: Natural Earth mixes statistical regions with municipalities, so the 80 current municipalities (70 outside Skopje plus the 10 that make up the City of Skopje) come from Overture. The City of Skopje itself is excluded to avoid overlapping its own municipalities.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the 80 current municipalities",
};

export const REPLACEMENT_JOBS: ReplacementJob[] = [
  job(INDONESIA_REPLACEMENT_CONFIG, "indonesia"),
  job(KAZAKHSTAN_REPLACEMENT_CONFIG, "kazakhstan", true),
  job(NEPAL_REPLACEMENT_CONFIG, "nepal", true),
  job(MYANMAR_REPLACEMENT_CONFIG, "myanmar", true),
  job(LATVIA_REPLACEMENT_CONFIG, "latvia", true),
  job(NORWAY_REPLACEMENT_CONFIG, "norway"),
  job(PHILIPPINES_REPLACEMENT_CONFIG, "philippines", true),
  job(NORTH_MACEDONIA_REPLACEMENT_CONFIG, "north-macedonia"),
];
