import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import worldCountries from "world-countries";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";
import type { LegacySnapshot } from "./pipeline/replacement";
import {
  REPLACEMENT_CONFIG_PATH,
  REPLACEMENT_EXTRACT_PATH,
  REPLACEMENT_POLICY_PATH,
} from "./pipeline/replacements";

/**
 * Adds countries to the replacement pipeline in two phases, so a whole batch is
 * fetched from Overture with one query and one area scan:
 *
 *   npm run data:countries -- --phase config --codes COD,GHA,KEN
 *       adds the extract-config entries (what to fetch). Then fetch with the Python
 *       importer and geometry scripts (see data/canonical/README.md).
 *   npm run data:countries -- --phase jobs --codes COD,GHA,KEN
 *       writes the policy jobs from the retained extract and the legacy rows.
 *
 * The playable level defaults to Overture's first level (region, admin level 1).
 * Name a different one per country with `--pair COD=county/2`.
 */
const LEDGER_PATH = "data/canonical/policies/playable-levels.json";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const read = <T>(file: string) => JSON.parse(readFileSync(path.join(root, file), "utf8")) as T;
const write = (file: string, value: unknown) =>
  writeFileSync(path.join(root, file), `${JSON.stringify(value, null, 2)}\n`);

function option(name: string) {
  const index = process.argv.indexOf(`--${name}`);
  return index >= 0 ? process.argv[index + 1] : undefined;
}
function options(name: string) {
  return process.argv.flatMap((arg, index) => (process.argv[index - 1] === `--${name}` ? [arg] : []));
}

/** ISO 3166-1 alpha-2 for runtime codes the reference data does not know. */
const EXTRA_ISO2: Record<string, string> = { KOS: "XK", SXM: "SX", MAF: "MF", VAT: "VA" };

type Jurisdiction = {
  id: string;
  label: string;
  countryCodes: string[];
  adm0Code: string;
  playableSubtypes: string[];
  adminLevels: number[];
  playable: Array<{ subtype: string; adminLevel: number }>;
  focus: string;
};

function slugify(name: string) {
  return name
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function iso2For(code: string) {
  return EXTRA_ISO2[code] || worldCountries.find((country) => country.cca3 === code)?.cca2;
}

const codes = (option("codes") || "").split(",").filter(Boolean);
const phase = option("phase");
if (!codes.length || (phase !== "config" && phase !== "jobs" && phase !== "ledger")) {
  throw new Error("Usage: --phase config|jobs|ledger --codes AAA,BBB [--pair AAA=county/2]");
}
const pairs = new Map(
  options("pair").map((value) => {
    const [code, pair] = value.split("=");
    const [subtype, level] = pair.split("/");
    return [code, { subtype, adminLevel: Number(level) }] as const;
  }),
);

const ledger = read<{ countries: Array<{ code: string; name: string; expectedCount: number; level: string }> }>(
  "data/canonical/policies/playable-levels.json",
).countries;
const countryRegions = read<CountryRegionLookup>("public/data/country-regions.json");
const config = read<{ nameLanguages: string[]; jurisdictions: Jurisdiction[] } & Record<string, unknown>>(
  REPLACEMENT_CONFIG_PATH,
);

function languagesFor(code: string) {
  const configured = (countryRegions[code]?.languageCodes || []).slice(0, 3);
  return configured.length ? configured : ["en"];
}

if (phase === "config") {
  for (const code of codes) {
    const entry = ledger.find((item) => item.code === code);
    const iso2 = iso2For(code);
    if (!entry || !iso2) {
      throw new Error(`${code}: not a runtime country with an ISO code (add it to EXTRA_ISO2 if it should be).`);
    }
    const slug = slugify(entry.name);
    if (config.jurisdictions.some((item) => item.id === slug || item.adm0Code === code)) {
      console.log(`${code}: already configured`);
      continue;
    }
    const pair = pairs.get(code) || { subtype: "region", adminLevel: 1 };
    config.jurisdictions.push({
      id: slug,
      label: entry.name,
      countryCodes: [iso2],
      adm0Code: code,
      playableSubtypes: [pair.subtype],
      adminLevels: [pair.adminLevel],
      playable: [pair],
      focus: `First-level divisions of ${entry.name} (${pair.subtype}, admin level ${pair.adminLevel}).`,
    });
    for (const language of ["en", ...languagesFor(code)]) {
      if (!config.nameLanguages.includes(language)) {
        config.nameLanguages.push(language);
      }
    }
    console.log(`${code}: configured as ${slug}`);
  }
  write(REPLACEMENT_CONFIG_PATH, config);
} else if (phase === "ledger") {
  // Record the migration in the playable-level ledger from the policy jobs.
  const document = read<{ countries: Array<Record<string, unknown>> } & Record<string, unknown>>(
    LEDGER_PATH,
  );
  const policy = read<{ jobs: Array<Record<string, unknown>> }>(REPLACEMENT_POLICY_PATH);
  const today = new Date().toISOString().slice(0, 10);
  for (const code of codes) {
    const entry = document.countries.find((item) => item.code === code);
    const job = policy.jobs.find((item) => item.legacyCountryCode === code);
    if (!entry || !job) {
      throw new Error(`${code}: needs a ledger entry and a policy job.`);
    }
    entry.status = "official-first-level";
    entry.level = job.unitLabel;
    entry.expectedCount = job.expectedCount;
    delete entry.officialLevel;
    entry.reason = `Replaced with current Overture 2026-10-21.0 first-level divisions (${job.expectedCount} units, ${job.expectedLegacyCount} Natural Earth rows before).`;
    entry.reviewedAt = today;
  }
  write(LEDGER_PATH, document);
  console.log(`Updated ${codes.length} ledger entries`);
} else {
  type Extract = {
    jurisdictions: Array<{
      id: string;
      divisions: Array<{ subtype: string; adminLevel: number | null; wikidata: string | null; localType?: { en?: string } | null }>;
    }>;
  };
  const extract = read<Extract>(REPLACEMENT_EXTRACT_PATH);
  const policy = read<{ jobs: Array<Record<string, unknown>> }>(REPLACEMENT_POLICY_PATH);

  for (const code of codes) {
    const jurisdiction = config.jurisdictions.find((item) => item.adm0Code === code);
    const entry = ledger.find((item) => item.code === code);
    if (!jurisdiction || !entry) {
      throw new Error(`${code}: run the config phase first.`);
    }
    if (policy.jobs.some((job) => job.legacyCountryCode === code)) {
      console.log(`${code}: job already exists`);
      continue;
    }
    const retained = extract.jurisdictions.find((item) => item.id === jurisdiction.id);
    if (!retained) {
      throw new Error(`${code}: not in the retained extract; run the importer first.`);
    }
    const pair = jurisdiction.playable[0];
    const playable = retained.divisions.filter(
      (division) => division.subtype === pair.subtype && division.adminLevel === pair.adminLevel,
    );
    const legacy = read<LegacySnapshot>(`data/canonical/legacy/${code}.natural-earth.json`);
    const types = new Map<string, number>();
    for (const division of playable) {
      const type = division.localType?.en;
      if (type) {
        types.set(type, (types.get(type) || 0) + 1);
      }
    }
    const commonType = [...types].sort((a, b) => b[1] - a[1])[0]?.[0] || "Region";
    const label = jurisdiction.label;
    const continent = (countryRegions[code]?.region || "world").toLowerCase().replace(/\s+/g, "-");
    policy.jobs.push({
      slug: jurisdiction.id,
      editorialSupplement: false,
      runtimeIdPrefix: `${code}-OV`,
      defaultTypeEn: commonType[0].toUpperCase() + commonType.slice(1),
      id: jurisdiction.id,
      label,
      unitLabel: "first-level divisions",
      legacyCountryCode: code,
      countryCode: jurisdiction.countryCodes[0],
      countryName: countryRegions[code]?.name || label,
      expectedCount: playable.length,
      expectedLegacyCount: legacy.features.length,
      localLanguages: languagesFor(code),
      geographicRegions: [`geo-${continent}`],
      quizCollections: [`quiz-${jurisdiction.id}-first-level`],
      reviewReason: `${label} replacement slice: the ${playable.length} current first-level divisions from Overture ${REPLACEMENT_EXTRACT_PATH.match(/(\d{4}-\d{2}-\d{2}\.\d)/)?.[1] || ""} replace the ${legacy.features.length} Natural Earth rows.`,
      geometryPolicy: `Overture land geometry (2% detail tier, 1% in the world map) replaces Natural Earth for the ${playable.length} current first-level divisions of ${label}`,
    });
    console.log(`${code}: ${playable.length} units (legacy ${legacy.features.length}), type ${commonType}`);
  }
  write(REPLACEMENT_POLICY_PATH, policy);
}
