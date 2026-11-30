import worldCountries from "world-countries";
import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";

export type EntityType = "sovereign" | "limited-recognition" | "territory" | "other";

export type Entity = {
  code: string;
  name: string;
  entityType: EntityType;
  continent: string;
  continentSource: string;
  alsoIn?: string[];
};

export type ContinentSnapshot = {
  pages: Array<{
    continent: string;
    revisionId: number;
    entries: Array<{ title: string; rank: number | null }>;
  }>;
};

/**
 * Wikipedia article titles that world-countries' names do not resolve. An
 * empty string deliberately skips the entry (an unrecognised polity, a zone,
 * or a sub-region that has no list of its own here).
 */
const TITLE_CODES: Record<string, string> = {
  "Republic of Ireland": "IRL",
  "Georgia (country)": "GEO",
  "Bailiwick of Guernsey": "GGY",
  "Åland": "ALD",
  "Northern Cyprus": "CYN",
  "Kosovo": "KOS",
  "Palestine": "PSX",
  "State of Palestine": "PSX",
  "Sahrawi Arab Democratic Republic": "SAH",
  "Western Sahara": "SAH",
  "Somaliland": "SOL",
  "Taiwan": "TWN",
  "Antarctica": "ATA",
  "Falkland Islands": "FLK",
  "Clipperton Island": "CLP",
  "Turkey": "TUR",
  "South Sudan": "SDS",
  // listed by Wikipedia on its own, but separate subdivisions inside another runtime entry
  "Guadeloupe": "",
  "Martinique": "",
  "French Guiana": "",
  "Caribbean Netherlands": "",
  "Hawaii": "",
  "Easter Island": "",
  "Christmas Island": "",
  "Cocos (Keeling) Islands": "",
  "Tokelau": "",
  // unrecognised polities, zones and sub-regions with no list of their own here
  "Abkhazia": "",
  "South Ossetia": "",
  "Transnistria": "",
  "Svalbard": "",
  "Akrotiri and Dhekelia": "",
  "Exclusive economic zone": "",
};

/** Runtime codes that world-countries does not know, with the name the quiz shows. */
const SPECIAL_NAMES: Record<string, string> = {
  ALD: "Aland",
  ATC: "Ashmore and Cartier Islands",
  CLP: "Clipperton Island",
  CSI: "Coral Sea Islands",
  CYN: "Northern Cyprus",
  ESB: "Dhekelia Sovereign Base Area",
  IOA: "Indian Ocean Territories",
  KAB: "Baikonur",
  KAS: "Siachen Glacier",
  KOS: "Kosovo",
  PGA: "Spratly Islands",
  PSX: "Palestine",
  SAH: "Western Sahara",
  SDS: "South Sudan",
  SOL: "Somaliland",
  USG: "Guantanamo Bay Naval Base",
  WSB: "Akrotiri Sovereign Base Area",
};

/**
 * Where the reference data's `independent` flag is not the quiz's answer.
 * Everything else is sovereign when world-countries says so, else a territory.
 */
const TYPE_OVERRIDES: Record<string, EntityType> = {
  // limited recognition: listed with the countries and labelled as such
  TWN: "limited-recognition",
  KOS: "limited-recognition",
  PSX: "limited-recognition",
  PSE: "limited-recognition",
  SAH: "limited-recognition",
  ESH: "limited-recognition",
  CYN: "limited-recognition",
  SOL: "limited-recognition",
  SDS: "sovereign",
  // neither a country nor a dependency in the usual sense
  ATA: "other",
  KAB: "other",
  KAS: "other",
  PGA: "other",
  USG: "other",
};

/** Codes outside every Wikipedia continent list. */
const MANUAL_CONTINENTS: Record<string, string> = {
  ATA: "Antarctic",
  ATF: "Antarctic",
  BVT: "Antarctic",
  HMD: "Antarctic",
  SGS: "Antarctic",
  // the sovereign base areas follow the island of Cyprus, which the quiz keeps in Asia
  ESB: "Asia",
  WSB: "Asia",
};

const CONTINENT_ORDER = ["Africa", "Asia", "Europe", "North America", "Oceania", "South America"];

function normalize(value: string) {
  return value
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/^the\s+/, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function nameIndex() {
  const index = new Map<string, string>();
  for (const country of worldCountries) {
    const names = [
      country.name.common,
      country.name.official,
      ...country.altSpellings.filter((value) => value.length > 3),
    ];
    for (const name of names) {
      const key = normalize(name);
      if (!index.has(key)) {
        index.set(key, country.cca3);
      }
    }
  }
  return index;
}

/** The continent the UN geoscheme implies, used where Wikipedia has no list entry. */
export function unContinent(region: string, subregion: string) {
  if (region === "Americas") {
    return subregion === "South America" ? "South America" : "North America";
  }
  return region;
}

export function deriveEntities(
  codes: string[],
  snapshot: ContinentSnapshot,
  countryRegions: CountryRegionLookup,
) {
  const index = nameIndex();
  const independent = new Map(worldCountries.map((country) => [country.cca3, country.independent]));
  const known = new Set(codes);
  const unmatched: string[] = [];
  const listed = new Map<string, Array<{ continent: string; revisionId: number }>>();

  for (const page of snapshot.pages) {
    for (const entry of page.entries) {
      const mapped =
        entry.title in TITLE_CODES ? TITLE_CODES[entry.title] : index.get(normalize(entry.title));
      if (mapped === "") {
        continue;
      }
      if (!mapped || !known.has(mapped)) {
        unmatched.push(`${page.continent}: ${entry.title}${mapped ? ` (${mapped})` : ""}`);
        continue;
      }
      const list = listed.get(mapped) || [];
      if (!list.some((item) => item.continent === page.continent)) {
        list.push({ continent: page.continent, revisionId: page.revisionId });
      }
      listed.set(mapped, list);
    }
  }

  const entities: Entity[] = codes
    .map((code) => {
      const info = countryRegions[code];
      const fallback = info ? unContinent(info.region, info.subregion) : undefined;
      const lists = listed.get(code);
      let continent: string;
      let continentSource: string;
      let alsoIn: string[] | undefined;

      if (MANUAL_CONTINENTS[code]) {
        continent = MANUAL_CONTINENTS[code];
        continentSource = "manual";
      } else if (lists?.length) {
        const names = lists
          .map((item) => item.continent)
          .sort((a, b) => CONTINENT_ORDER.indexOf(a) - CONTINENT_ORDER.indexOf(b));
        // a transcontinental country keeps the UN geoscheme's continent when Wikipedia lists it there
        continent = fallback && names.includes(fallback) ? fallback : names[0];
        continentSource = `wikipedia:${lists.find((item) => item.continent === continent)?.revisionId}`;
        if (names.length > 1) {
          alsoIn = names.filter((name) => name !== continent);
        }
      } else if (fallback) {
        continent = fallback;
        continentSource = "un-geoscheme";
      } else {
        continent = "Other";
        continentSource = "manual";
      }

      const entityType: EntityType =
        TYPE_OVERRIDES[code] ?? (independent.get(code) ? "sovereign" : "territory");
      return {
        code,
        name: info?.name || SPECIAL_NAMES[code] || code,
        entityType,
        continent,
        continentSource,
        ...(alsoIn ? { alsoIn } : {}),
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));

  return { entities, unmatched };
}
