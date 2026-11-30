import { describe, expect, it } from "vitest";
import countryRegions from "../../../public/data/country-regions.json";
import subdivisionMedia from "../../../public/data/subdivision-media.json";
import topology from "../../../public/data/admin1.topo.json";
import {
  buildNameIndex,
  hasCompetingLongerName,
  buildCollectionSummaries,
  buildCountrySummaries,
  buildRegionSummaries,
  isTerritoryType,
  assignCountryColorIndices,
  byCountryThenName,
  featureInScope,
  loadAdmin1Topology,
  normalizeGuess,
  preferredCountryColorIndex,
  scopeKey,
  scopeLabel,
} from "../../../src/geo/index";
import { filterAlternateNames, isCodeLikeAbbreviation } from "../../../src/geo/aliases";
import { mediaForFeature, mediaKindLabel } from "../../../src/domain/subdivisionMedia";
import { visibleTinyMarkerItems } from "../../../src/map/QuizMap";
import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";
import type {
  SubdivisionFeature,
  SubdivisionMediaData,
  SubdivisionMediaLookup,
} from "../../../src/domain/types";

const allFeatures = loadAdmin1Topology(
  topology,
  countryRegions as CountryRegionLookup,
);
const mediaLookup = (subdivisionMedia as SubdivisionMediaData).media || {};

function featuresFor(countryCode: string) {
  return allFeatures.filter(
    (feature) => feature.properties.countryCode === countryCode,
  );
}

function namesFor(
  index: Map<string, SubdivisionFeature[]>,
  answer: string,
) {
  return (index.get(normalizeGuess(answer)) || [])
    .map((feature) => feature.properties.name)
    .sort();
}

function countryNamesFor(
  index: Map<string, SubdivisionFeature[]>,
  answer: string,
) {
  return (index.get(normalizeGuess(answer)) || [])
    .map((feature) => `${feature.properties.country}: ${feature.properties.name}`)
    .sort();
}

function featureWithAliases(
  feature: SubdivisionFeature,
  aliases: string[],
  metadata: Partial<SubdivisionFeature["properties"]> = {},
): SubdivisionFeature {
  return {
    ...feature,
    properties: {
      ...feature.properties,
      ...metadata,
      aliases,
    },
  };
}

describe("normalizeGuess", () => {
  it("folds common Latin accents and spelling marks", () => {
    expect(normalizeGuess("Québec")).toBe(normalizeGuess("Quebec"));
    expect(normalizeGuess("Đồng Nai")).toBe(normalizeGuess("Dong Nai"));
    expect(normalizeGuess("Tromsø")).toBe(normalizeGuess("Tromso"));
    expect(normalizeGuess("Sjælland")).toBe(normalizeGuess("Sjaelland"));
    expect(normalizeGuess("Łódź")).toBe(normalizeGuess("Lodz"));
    expect(normalizeGuess("Île-de-France")).toBe(normalizeGuess("Ile de France"));
  });

  it("normalizes punctuation and spacing for typed answers", () => {
    expect(normalizeGuess("Saint-Pierre")).toBe("saint pierre");
    expect(normalizeGuess("A & B")).toBe("a and b");
    expect(normalizeGuess("Queen's County")).toBe("queens county");
    expect(normalizeGuess("  North--West / South-East  ")).toBe(
      "north west south east",
    );
    expect(normalizeGuess("Mexico D.F.")).toBe("mexico d f");
  });

  it("keeps meaningful non-Latin marks strict", () => {
    expect(normalizeGuess("จังหวัดน่าน")).not.toBe(normalizeGuess("จงหวดนาน"));
    expect(normalizeGuess("น่าน")).not.toBe(normalizeGuess("นาน"));
    expect(normalizeGuess("เชียงใหม่")).not.toBe(normalizeGuess("เชยงใหม"));
    expect(normalizeGuess("が")).not.toBe(normalizeGuess("か"));
    expect(normalizeGuess("ぱ")).not.toBe(normalizeGuess("は"));
    expect(normalizeGuess("กรุงเทพฯ")).not.toBe(normalizeGuess("กรงเทพฯ"));
  });
});

describe("loadAdmin1Topology", () => {
  it("returns the current playable feature set with stable core invariants", () => {
    const ids = new Set(allFeatures.map((feature) => feature.properties.id));
    const nullGeometryFeatures = allFeatures.filter(
      (feature) => !feature.geometry,
    );

    // 4,560 before the replacement slices: Indonesia 33->38, Kazakhstan 16->20,
    // Nepal 14->7, Myanmar 14->15, Latvia 119->42, Norway 21->15,
    // Philippines 118->83 and North Macedonia 84->80.
    expect(allFeatures).toHaveLength(4567);
    expect(ids.size).toBe(allFeatures.length);
    // Every country now has drawable geometry; VAT is drawn from a retained
    // ADM0 outline instead of the Natural Earth shape that collapsed to nothing.
    expect(nullGeometryFeatures).toEqual([]);
    expect(
      allFeatures.every((feature) => feature.properties.countryCode !== "-99"),
    ).toBe(true);
    expect(
      allFeatures.every((feature) =>
        feature.properties.aliases.some(
          (alias) =>
            normalizeGuess(alias) === normalizeGuess(feature.properties.name),
        ),
      ),
    ).toBe(true);
    expect(
      allFeatures.every(
        (feature) =>
          feature.properties.colorIndex >= 0 &&
          feature.properties.colorIndex < 11,
      ),
    ).toBe(true);
  });
});

describe("buildNameIndex", () => {
  it("keeps duplicate names ambiguous across countries", () => {
    const worldIndex = buildNameIndex(allFeatures);

    expect(countryNamesFor(worldIndex, "La Paz")).toEqual([
      "Bolivia: La Paz",
      "El Salvador: La Paz",
      "Honduras: La Paz",
    ]);
  });

  it("matches the Thai native spelling for Nan but not a mark-stripped typo", () => {
    const thailandIndex = buildNameIndex(featuresFor("THA"));

    expect(namesFor(thailandIndex, "จังหวัดน่าน")).toEqual(["Nan"]);
    expect(namesFor(thailandIndex, "จงหวดนาน")).toEqual([]);
  });

  it("does not accept US state postal abbreviations as answers", () => {
    const usaIndex = buildNameIndex(featuresFor("USA"));

    expect(namesFor(usaIndex, "California")).toEqual(["California"]);
    expect(namesFor(usaIndex, "CA")).toEqual([]);
    expect(namesFor(usaIndex, "N.D.")).toEqual([]);
  });

  it("rejects postal and ISO-like code aliases without dropping real names", () => {
    const california = featuresFor("USA").find(
      (feature) => feature.properties.name === "California",
    );
    const mexicoCity = featuresFor("MEX").find(
      (feature) => feature.properties.name === "Mexico City",
    );
    expect(california).toBeTruthy();
    expect(mexicoCity).toBeTruthy();

    const index = buildNameIndex([
      featureWithAliases(
        california!,
        ["California", "CA", "US-CA"],
        { code: "US-CA", postal: "CA" },
      ),
      featureWithAliases(
        mexicoCity!,
        ["Mexico City", "CDMX", "DF", "MX-CMX", "CMX"],
        { code: "MX-CMX", postal: "DF" },
      ),
    ]);

    expect(namesFor(index, "California")).toEqual(["California"]);
    expect(namesFor(index, "Mexico City")).toEqual(["Mexico City"]);
    expect(namesFor(index, "CDMX")).toEqual(["Mexico City"]);
    expect(namesFor(index, "CA")).toEqual([]);
    expect(namesFor(index, "US-CA")).toEqual([]);
    expect(namesFor(index, "DF")).toEqual([]);
    expect(namesFor(index, "MX-CMX")).toEqual([]);
    expect(namesFor(index, "CMX")).toEqual([]);
  });

  it("keeps corrected Denmark names without accepting the country name", () => {
    const denmarkIndex = buildNameIndex(featuresFor("DNK"));

    expect(namesFor(denmarkIndex, "Hovedstaden")).toEqual([
      "Capital Region of Denmark",
    ]);
    expect(namesFor(denmarkIndex, "Region Hovedstaden")).toEqual([
      "Capital Region of Denmark",
    ]);
    expect(namesFor(denmarkIndex, "Denmark")).toEqual([]);
  });

  it("uses corrected names and aliases for Mexico City", () => {
    const mexicoIndex = buildNameIndex(featuresFor("MEX"));

    expect(namesFor(mexicoIndex, "Mexico City")).toEqual(["Mexico City"]);
    expect(namesFor(mexicoIndex, "Distrito Federal")).toEqual(["Mexico City"]);
    expect(namesFor(mexicoIndex, "Ciudad de México")).toEqual(["Mexico City"]);
    expect(namesFor(mexicoIndex, "CDMX")).toEqual(["Mexico City"]);
  });

  it("keeps Canadian French names as aliases without displaying them as primary names", () => {
    const canada = featuresFor("CAN");
    const britishColumbia = canada.find(
      (feature) => feature.properties.name === "British Columbia",
    );
    const northwestTerritories = canada.find(
      (feature) => feature.properties.name === "Northwest Territories",
    );
    const newfoundland = canada.find(
      (feature) => feature.properties.name === "Newfoundland and Labrador",
    );
    const canadaIndex = buildNameIndex(canada);

    expect(britishColumbia?.properties.nativeNames).toContainEqual({
      display: false,
      lang: "fr",
      name: "Colombie-Britannique",
    });
    expect(namesFor(canadaIndex, "Colombie-Britannique")).toEqual([
      "British Columbia",
    ]);
    expect(northwestTerritories?.properties.nativeNames).toContainEqual({
      display: false,
      lang: "fr",
      name: "Territoires du Nord-Ouest",
    });
    expect(newfoundland?.properties.nativeNames).toContainEqual({
      display: false,
      lang: "fr",
      name: "Terre-Neuve-et-Labrador",
    });
    expect(namesFor(canadaIndex, "Territoires du Nord-Ouest")).toEqual([
      "Northwest Territories",
    ]);
    expect(namesFor(canadaIndex, "Terre-Neuve-et-Labrador")).toEqual([
      "Newfoundland and Labrador",
    ]);
  });

  it("uses playable Seychelles district display names and aliases", () => {
    const seychelles = featuresFor("SYC");
    const seychellesIndex = buildNameIndex(seychelles);
    const displayNames = seychelles.map((feature) => feature.properties.name);

    // Overture has no "Outer Islands" district, but has the two Perseverance districts
    expect(displayNames).toContain("Ile Perseverance 1");
    expect(displayNames).toContain("Grand'Anse Mahé");
    expect(displayNames).toContain("La Digue and Inner Islands");
    expect(displayNames).toContain("English River");
    expect(
      displayNames.filter((name) => name === "Grand'Anse Praslin"),
    ).toHaveLength(1);
    expect(namesFor(seychellesIndex, "Takamaka")).toEqual(["Takamaka"]);
    expect(namesFor(seychellesIndex, "La Digue")).toEqual([
      "La Digue and Inner Islands",
    ]);
    expect(namesFor(seychellesIndex, "La Rivière Anglaise")).toEqual([
      "English River",
    ]);
  });

  it("uses Vietnam's 2025 provincial-level reorganization", () => {
    const vietnam = featuresFor("VNM");
    const vietnamIndex = buildNameIndex(vietnam);
    const displayNames = vietnam.map((feature) => feature.properties.name).sort();

    expect(vietnam).toHaveLength(34);
    expect(vietnam.filter((feature) => feature.properties.typeEn === "Province")).toHaveLength(28);
    expect(vietnam.filter((feature) => feature.properties.typeEn === "Municipality")).toHaveLength(6);
    expect(
      vietnam.every((feature) => feature.properties.id.startsWith("VNM-2025-")),
    ).toBe(true);
    expect(displayNames).toContain("Huế");
    expect(displayNames).toContain("Hồ Chí Minh");
    expect(displayNames).toContain("Đà Nẵng");
    expect(displayNames).toContain("Đắk Lắk");
    expect(displayNames).toContain("Thái Nguyên");
    expect(displayNames).not.toContain("Da Nang");
    expect(displayNames).not.toContain("Dak Lak");
    expect(displayNames).not.toContain("Ho Chi Minh City");
    expect(displayNames).not.toContain("Bình Dương");
    expect(displayNames).not.toContain("Bà Rịa-Vũng Tàu");
    expect(displayNames).not.toContain("Quảng Nam");
    expect(displayNames).not.toContain("Kon Tum");
    expect(displayNames).not.toContain("Northeast Vietnam");
    expect(namesFor(vietnamIndex, "Da Nang")).toEqual(["Đà Nẵng"]);
    expect(namesFor(vietnamIndex, "Dak Lak")).toEqual(["Đắk Lắk"]);
    expect(namesFor(vietnamIndex, "Đà Nẵng")).toEqual(["Đà Nẵng"]);
    expect(namesFor(vietnamIndex, "Đắk Lắk")).toEqual(["Đắk Lắk"]);
    expect(namesFor(vietnamIndex, "Thanh pho Da Nang")).toEqual(["Đà Nẵng"]);
    expect(namesFor(vietnamIndex, "Tinh Dak Lak")).toEqual(["Đắk Lắk"]);
    expect(namesFor(vietnamIndex, "Tỉnh Đắk Lắk")).toEqual(["Đắk Lắk"]);
    expect(namesFor(vietnamIndex, "Ho Chi Minh")).toEqual(["Hồ Chí Minh"]);
    expect(namesFor(vietnamIndex, "Ho Chi Minh City")).toEqual(["Hồ Chí Minh"]);
    expect(namesFor(vietnamIndex, "Thành phố Hồ Chí Minh")).toEqual(["Hồ Chí Minh"]);
    expect(namesFor(vietnamIndex, "Thanh pho Ho Chi Minh")).toEqual(["Hồ Chí Minh"]);
    expect(namesFor(vietnamIndex, "Bình Dương")).toEqual([
      "Hồ Chí Minh",
    ]);
    expect(namesFor(vietnamIndex, "Ba Ria Vung Tau")).toEqual([
      "Hồ Chí Minh",
    ]);
    expect(namesFor(vietnamIndex, "Quảng Nam")).toEqual(["Đà Nẵng"]);
    expect(namesFor(vietnamIndex, "Kon Tum")).toEqual(["Quảng Ngãi"]);
    expect(namesFor(vietnamIndex, "Bắc Kạn")).toEqual(["Thái Nguyên"]);
    expect(namesFor(vietnamIndex, "Thừa Thiên Huế")).toEqual(["Huế"]);
    expect(namesFor(vietnamIndex, "Red River Delta")).toEqual([]);
    expect(namesFor(vietnamIndex, "Northeast Vietnam")).toEqual([]);
    expect(namesFor(vietnamIndex, "Dong Bac")).toEqual([]);
    expect(namesFor(vietnamIndex, "Dong Nam Bo")).toEqual([]);
    expect(namesFor(vietnamIndex, "South East")).toEqual([]);
  });

  it("builds deterministic sorted quiz lists", () => {
    const denmark = featuresFor("DNK").sort(byCountryThenName);

    expect(denmark.map((feature) => feature.properties.name)).toEqual([
      "Capital Region of Denmark",
      "Central Denmark",
      "North Denmark",
      "Southern Denmark",
      "Zealand",
    ]);
  });
});

describe("country color assignment", () => {
  it("chooses different palette slots for adjacent countries when possible", () => {
    const adjacency = new Map([
      ["AAA", new Set(["BBB", "CCC"])],
      ["BBB", new Set(["AAA", "CCC"])],
      ["CCC", new Set(["AAA", "BBB"])],
      ["DDD", new Set<string>()],
    ]);
    const colors = assignCountryColorIndices(
      ["AAA", "BBB", "CCC", "DDD"],
      adjacency,
      3,
    );

    expect(colors.get("AAA")).not.toBe(colors.get("BBB"));
    expect(colors.get("AAA")).not.toBe(colors.get("CCC"));
    expect(colors.get("BBB")).not.toBe(colors.get("CCC"));
    expect(colors.get("DDD")).toBe(preferredCountryColorIndex("DDD", 3));
  });
});

describe("country, region, and scope helpers", () => {
  it("builds sorted country summaries with transformed subdivision counts", () => {
    const countries = buildCountrySummaries(allFeatures);

    expect(countries[0].name).toBe("Afghanistan");
    expect(countries.find((country) => country.code === "JPN")).toMatchObject({
      count: 47,
      name: "Japan",
      region: "Asia",
      subregion: "Eastern Asia",
    });
    expect(countries.find((country) => country.code === "VNM")?.count).toBe(34);
  });

  it("rolls countries into region summaries", () => {
    const regions = buildRegionSummaries(allFeatures);
    const asia = regions.find((region) => region.name === "Asia");
    const eastAsia = regions.find((region) => region.name === "East Asia");
    const southeastAsia = regions.find(
      (region) => region.name === "Southeast Asia",
    );
    const arabWorld = regions.find((region) => region.name === "Arab World");

    expect(regions.map((region) => region.name)).toEqual(expect.arrayContaining([
      "Africa",
      "Northern Africa",
      "Western Africa",
      "Central Africa",
      "Eastern Africa",
      "Southern Africa",
      "Americas",
      "North America",
      "Caribbean",
      "Central America",
      "South America",
      "Asia",
      "East Asia",
      "Southeast Asia",
      "South Asia",
      "Central Asia",
      "Western Asia",
      "Arab World",
      "Europe",
      "Oceania",
      "Antarctic",
    ]));
    expect(asia?.countries).toBeGreaterThan(40);
    const inRegion = (region: string) =>
      allFeatures.filter((feature) => feature.properties.region === region).length;
    const inSubregion = (subregion: string) =>
      allFeatures.filter((feature) => feature.properties.subregion === subregion).length;
    expect(asia?.count).toBe(inRegion("Asia"));
    expect(eastAsia?.count).toBe(inSubregion("Eastern Asia"));
    expect(southeastAsia?.count).toBe(inSubregion("South-Eastern Asia"));
    expect(arabWorld?.countries).toBeGreaterThan(10);
  });

  it("puts overseas subdivisions in the region they physically belong to", () => {
    const unit = (code: string, name: string) =>
      featuresFor(code).find((feature) => feature.properties.name === name)?.properties;

    expect(unit("FRA", "Réunion")).toMatchObject({ region: "Africa", subregion: "Eastern Africa" });
    expect(unit("FRA", "French Guiana")).toMatchObject({ region: "South America", subregion: "South America" });
    expect(unit("FRA", "Guadeloupe")).toMatchObject({ region: "North America", subregion: "Caribbean" });
    expect(unit("NLD", "Bonaire")).toMatchObject({ region: "North America", subregion: "Caribbean" });
    expect(unit("USA", "Hawaii")).toMatchObject({ region: "Oceania", subregion: "Polynesia" });
    // the country itself is unchanged, so country summaries and its own region stay put
    expect(unit("FRA", "Réunion")).toMatchObject({ countryRegion: "Europe" });
    expect(unit("FRA", "Nord")?.region).toBe("Europe");

    const countries = buildCountrySummaries(allFeatures);
    expect(countries.find((country) => country.code === "FRA")?.region).toBe("Europe");
    expect(countries.find((country) => country.code === "USA")?.region).toBe("North America");
  });

  it("follows Wikipedia's continents, so North America includes the Caribbean and Central America", () => {
    const inNorthAmerica = (code: string) =>
      featuresFor(code).some((feature) =>
        featureInScope(feature, { kind: "region", value: "North America" }),
      );

    for (const code of ["CAN", "USA", "MEX", "GRL", "BHS", "CUB", "JAM", "GTM", "PAN", "BMU"]) {
      expect(inNorthAmerica(code), code).toBe(true);
    }
    expect(inNorthAmerica("BRA")).toBe(false);
    expect(
      featuresFor("BRA").every((feature) =>
        featureInScope(feature, { kind: "region", value: "South America" }),
      ),
    ).toBe(true);
    // the Americas region is both continents
    expect(featureInScope(featuresFor("BRA")[0], { kind: "region", value: "Americas" })).toBe(true);
    expect(featureInScope(featuresFor("BHS")[0], { kind: "region", value: "Americas" })).toBe(true);
    expect(featureInScope(featuresFor("BHS")[0], { kind: "region", value: "Caribbean" })).toBe(true);
  });

  it("separates countries from territories and special areas", () => {
    const countries = buildCountrySummaries(allFeatures);
    const type = (code: string) => countries.find((country) => country.code === code)?.entityType;

    expect(type("JPN")).toBe("sovereign");
    expect(type("VAT")).toBe("sovereign");
    expect(type("TWN")).toBe("limited-recognition");
    expect(type("KOS")).toBe("limited-recognition");
    expect(type("PRI")).toBe("territory");
    expect(type("WSB")).toBe("territory");
    expect(type("ESB")).toBe("territory");
    expect(type("ATA")).toBe("other");
    expect(countries.filter((country) => country.entityType === "sovereign")).toHaveLength(194);
    expect(countries.every((country) => country.entityType)).toBe(true);
    expect(isTerritoryType("territory")).toBe(true);
    expect(isTerritoryType("limited-recognition")).toBe(false);
  });

  it("keeps overseas units out of the wrong region quiz", () => {
    const frenchInEurope = allFeatures.filter(
      (feature) =>
        feature.properties.countryCode === "FRA" &&
        featureInScope(feature, { kind: "region", value: "Europe" }),
    );
    const frenchNames = frenchInEurope.map((feature) => feature.properties.name);

    expect(frenchNames).not.toEqual(expect.arrayContaining(["Réunion"]));
    expect(frenchNames).not.toEqual(expect.arrayContaining(["French Guiana"]));
    expect(frenchNames.length).toBeGreaterThan(10);

    const africa = allFeatures.filter((feature) =>
      featureInScope(feature, { kind: "region", value: "Africa" }),
    );
    expect(africa.some((feature) => feature.properties.name === "Réunion")).toBe(true);

    const russianRegions = featuresFor("RUS");
    const inEurope = russianRegions.filter((feature) => feature.properties.region === "Europe");
    const inAsia = russianRegions.filter((feature) => feature.properties.region === "Asia");
    expect(inEurope.length).toBeGreaterThan(30);
    expect(inAsia.length).toBeGreaterThan(15);
    expect(inEurope.length + inAsia.length).toBe(russianRegions.length);
  });

  it("puts every administered territory in its sovereign's collection", () => {
    const inCollection = (id: string, code: string) =>
      featuresFor(code).every((feature) =>
        featureInScope(feature, { kind: "collection", value: id }),
      ) && featuresFor(code).length > 0;

    // Christmas and Cocos Islands share the code IOA ("Indian Ocean Territories")
    expect(inCollection("australia-and-territories", "IOA")).toBe(true);
    expect(inCollection("australia-and-territories", "HMD")).toBe(true);
    expect(inCollection("france-and-overseas", "CLP")).toBe(true);
    expect(inCollection("united-kingdom-and-overseas", "ESB")).toBe(true);
    expect(inCollection("united-kingdom-and-overseas", "WSB")).toBe(true);
    expect(inCollection("united-states-and-territories", "USG")).toBe(true);
  });

  it("accepts the usual names of the Cocos and Christmas Islands", () => {
    const index = buildNameIndex(featuresFor("IOA"));

    expect(namesFor(index, "Christmas Island")).toEqual(["Christmas Island"]);
    expect(namesFor(index, "Cocos Islands")).toEqual(["Cocos"]);
    expect(namesFor(index, "Keeling Islands")).toEqual(["Cocos"]);
    expect(namesFor(index, "Cocos (Keeling) Islands")).toEqual(["Cocos"]);
  });

  it("builds political collections without changing regions", () => {
    const collections = buildCollectionSummaries(allFeatures);
    const names = collections.map((collection) => collection.id);
    expect(names).toEqual(
      expect.arrayContaining(["united-states-and-territories", "france-and-overseas"]),
    );

    const france = collections.find((collection) => collection.id === "france-and-overseas");
    const members = allFeatures.filter((feature) =>
      featureInScope(feature, { kind: "collection", value: "france-and-overseas" }),
    );
    expect(members.length).toBe(france?.count);
    expect(france?.countries).toBeGreaterThan(3);
    expect(members.some((feature) => feature.properties.name === "Réunion")).toBe(true);
    // being in a collection does not move a unit's region
    expect(
      members.find((feature) => feature.properties.name === "Réunion")?.properties.region,
    ).toBe("Africa");
    expect(
      featureInScope(featuresFor("JPN")[0], { kind: "collection", value: "france-and-overseas" }),
    ).toBe(false);
    expect(scopeLabel(
        { kind: "collection", value: "france-and-overseas" },
        buildCountrySummaries(allFeatures),
      )).toBe(
      "France and overseas",
    );
  });

  it("checks feature scope membership and labels", () => {
    const countries = buildCountrySummaries(allFeatures);
    const japan = featuresFor("JPN")[0];
    const vietnam = featuresFor("VNM")[0];
    const cuba = featuresFor("CUB")[0];
    const egypt = featuresFor("EGY")[0];

    expect(featureInScope(japan, { kind: "world", value: "world" })).toBe(true);
    expect(featureInScope(japan, { kind: "country", value: "JPN" })).toBe(true);
    expect(featureInScope(japan, { kind: "country", value: "CAN" })).toBe(false);
    expect(featureInScope(japan, { kind: "region", value: "Asia" })).toBe(true);
    expect(featureInScope(japan, { kind: "region", value: "Europe" })).toBe(false);
    expect(featureInScope(japan, { kind: "region", value: "East Asia" })).toBe(true);
    expect(featureInScope(vietnam, { kind: "region", value: "Southeast Asia" })).toBe(true);
    expect(featureInScope(cuba, { kind: "region", value: "Caribbean" })).toBe(true);
    expect(featureInScope(egypt, { kind: "region", value: "Arab World" })).toBe(true);
    expect(scopeKey({ kind: "country", value: "JPN" })).toBe("country:JPN");
    expect(scopeLabel({ kind: "world", value: "world" }, countries)).toBe("World");
    expect(scopeLabel({ kind: "region", value: "Asia" }, countries)).toBe("Asia");
    expect(scopeLabel({ kind: "region", value: "East Asia" }, countries)).toBe("East Asia");
    expect(scopeLabel({ kind: "country", value: "JPN" }, countries)).toBe("Japan");
    expect(scopeLabel({ kind: "country", value: "XXX" }, countries)).toBe("XXX");
  });
});

describe("visibleTinyMarkerItems", () => {
  it("keeps required collapsed-geometry markers visible when optional markers are off", () => {
    const required = { id: "collapsed-point", tinyMarker: { alwaysVisible: true } };
    const optional = { id: "SYC-5220", tinyMarker: { alwaysVisible: false } };

    expect(visibleTinyMarkerItems([required, optional], false)).toEqual([
      required,
    ]);
    expect(visibleTinyMarkerItems([required, optional], true)).toEqual([
      required,
      optional,
    ]);
  });
});

describe("mediaForFeature", () => {
  it("matches subdivision media by Wikidata ID", () => {
    const california = featuresFor("USA").find(
      (feature) => feature.properties.name === "California",
    );
    expect(california?.properties.wikidataId).toBeTruthy();

    const media = {
      commonsUrl: "https://commons.wikimedia.org/wiki/File:Flag_of_California.svg",
      file: "Flag of California.svg",
      imageUrl:
        "https://commons.wikimedia.org/wiki/Special:Redirect/file/Flag%20of%20California.svg?width=180",
      kind: "flag" as const,
    };
    const lookup: SubdivisionMediaLookup = {
      [california?.properties.wikidataId || ""]: media,
    };

    expect(mediaForFeature(california, lookup)).toEqual(media);
    expect(mediaKindLabel(media)).toBe("Flag");
  });

  it("does not attach old member media to synthetic merged subdivisions", () => {
    const daNang = featuresFor("VNM").find(
      (feature) => feature.properties.name === "Đà Nẵng",
    );
    const lookup: SubdivisionMediaLookup = {
      Q25282: {
        commonsUrl: "https://commons.wikimedia.org/wiki/File:Unused.svg",
        file: "Unused.svg",
        imageUrl: "https://commons.wikimedia.org/wiki/Special:Redirect/file/Unused.svg",
        kind: "emblem",
      },
    };

    expect(daNang?.properties.wikidataId).toBeUndefined();
    expect(mediaForFeature(daNang, lookup)).toBeUndefined();
    expect(mediaKindLabel(lookup.Q25282)).toBe("Emblem");
  });

  it("uses Hokkaido's reviewed prefectural identity for media", () => {
    const hokkaido = featuresFor("JPN").find(
      (feature) => feature.properties.name === "Hokkaidō",
    );
    const media = mediaForFeature(hokkaido, mediaLookup);

    expect(hokkaido?.properties.wikidataId).toBe("Q35581");
    expect(hokkaido?.properties.canonicalWikidataId).toBe("Q1037393");
    expect(media?.kind).toBe("flag");
    expect(media?.file).toBe("Flag of Hokkaido Prefecture.svg");
  });
});

describe("alias admission", () => {
  it("detects code-like Latin abbreviations without touching real names", () => {
    for (const code of ["NTT", "NTB", "RM", "XIV", "K", "K.P.", "F.C.T."]) {
      expect(isCodeLikeAbbreviation(code), code).toBe(true);
    }

    for (const name of ["Ain", "Oyo", "Edo", "Osh", "Mon", "Tak", "北海道", "ภูเก็ต", "Ohio"]) {
      expect(isCodeLikeAbbreviation(name), name).toBe(false);
    }
  });

  it("only trusts very short alternate names that a second field repeats", () => {
    const admitted = (values: string[], corroboratingValues: string[] = []) =>
      filterAlternateNames(values, { corroboratingValues, primaryName: "Example Province" });

    expect(admitted(["Fly"])).toEqual([]);
    expect(admitted(["Fly"], ["Fly"])).toEqual(["Fly"]);
    expect(admitted(["K"], ["K"])).toEqual([]);
    expect(admitted(["NTT|Nusa Tenggara"])).toEqual(["Nusa Tenggara"]);
    expect(admitted(["Example"])).toEqual(["Example"]);
    expect(admitted(["Longer Alternate Name"])).toEqual(["Longer Alternate Name"]);
    expect(admitted(["北海道", "ภูเก็ต"])).toEqual(["北海道", "ภูเก็ต"]);
  });

  it("rejects stored codes and noisy short alternates across the real data", () => {
    const worldIndex = buildNameIndex(allFeatures);

    for (const noise of ["NTT", "NTB", "RM", "IX", "XIV", "K", "Fly", "Kut", "Ubs", "Nil"]) {
      expect(namesFor(worldIndex, noise), noise).toEqual([]);
    }
  });

  it("keeps genuine short place names playable", () => {
    const worldIndex = buildNameIndex(allFeatures);

    expect(namesFor(worldIndex, "Oyo")).toEqual(["Oyo State"]);
    expect(namesFor(worldIndex, "Edo")).toEqual(["Edo State", "Tokyo"]);
    expect(namesFor(worldIndex, "Ezo")).toEqual(["Hokkaidō"]);
    expect(namesFor(worldIndex, "Mon")).toEqual(["Mon State"]);
    expect(namesFor(worldIndex, "Baa")).toEqual(["Baa Atoll"]);
    expect(namesFor(buildNameIndex(featuresFor("FRA")), "Ain")).toEqual(["Ain"]);
    expect(namesFor(buildNameIndex(featuresFor("KGZ")), "Osh")).toContain("Osh");
  });

  it("explicit editorial aliases bypass the abbreviation filter", () => {
    expect(namesFor(buildNameIndex(featuresFor("MEX")), "CDMX")).toEqual(["Mexico City"]);
  });

  it("accepts the Saint-Pierre abbreviations and collectivity name", () => {
    const spm = buildNameIndex(featuresFor("SPM"));
    expect(namesFor(spm, "St Pierre and Miquelon").sort()).toEqual([
      "Miquelon-Langlade",
      "Saint-Pierre",
    ]);
    expect(namesFor(spm, "Saint Pierre et Miquelon").sort()).toEqual([
      "Miquelon-Langlade",
      "Saint-Pierre",
    ]);
    expect(namesFor(spm, "St Pierre")).toEqual(["Saint-Pierre"]);
    expect(namesFor(spm, "Saint Pierre")).toEqual(["Saint-Pierre"]);
    expect(namesFor(spm, "Saint-Pierre")).toEqual(["Saint-Pierre"]);
    expect(namesFor(spm, "Miquelon")).toEqual(["Miquelon-Langlade"]);
    expect(namesFor(spm, "Miquelon-Langlade")).toEqual(["Miquelon-Langlade"]);
  });

  it("accepts the common names of Chilean regions", () => {
    const chile = buildNameIndex(featuresFor("CHL"));

    expect(namesFor(chile, "Magallanes")).toEqual(["Magallanes"]);
    expect(namesFor(chile, "Metropolitana")).toEqual(["Santiago Metropolitan"]);
    expect(namesFor(chile, "Santiago")).toEqual(["Santiago Metropolitan"]);
    expect(namesFor(chile, "Magallanes y de la Antártica Chilena")).toEqual([
      "Magallanes",
    ]);
    expect(namesFor(chile, "RM")).toEqual([]);
    expect(namesFor(chile, "MA")).toEqual([]);
  });
});

describe("type labels", () => {
  it("never exposes the raw pipe-joined source type", () => {
    expect(
      allFeatures.some(
        (feature) =>
          feature.properties.type.includes("|") ||
          feature.properties.typeEn.includes("|"),
      ),
    ).toBe(false);
    expect(
      allFeatures.some((feature) => feature.properties.typeEn === "Commune / Municipality"),
    ).toBe(true);
    expect(allFeatures.every((feature) => feature.properties.typeEn.trim())).toBe(true);
  });
});

describe("hasCompetingLongerName", () => {
  const index = buildNameIndex([...featuresFor("MMR"), ...featuresFor("IRL")]);

  it("waits when a longer name would add a different subdivision", () => {
    expect(hasCompetingLongerName(index, normalizeGuess("Mon"), new Set())).toBe(true);
  });

  it("does not wait for longer names that belong to the same subdivision", () => {
    expect(hasCompetingLongerName(index, normalizeGuess("Monaghan"), new Set())).toBe(false);
  });

  it("does not wait once the competing subdivisions are already found", () => {
    const found = new Set(
      [...index.entries()]
        .filter(([key]) => key !== "mon" && key.startsWith("mon"))
        .flatMap(([, features]) =>
          features
            .filter((feature) => feature.properties.name !== "Mon State")
            .map((feature) => feature.properties.id),
        ),
    );

    expect(hasCompetingLongerName(index, normalizeGuess("Mon"), found)).toBe(false);
  });

  it("never waits for names that do not match anything yet", () => {
    expect(hasCompetingLongerName(index, normalizeGuess("Mo"), new Set())).toBe(false);
    expect(hasCompetingLongerName(index, normalizeGuess("Atlantis"), new Set())).toBe(false);
  });
});
