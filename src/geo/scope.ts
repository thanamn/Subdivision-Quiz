import regionPolicy from "../../data/canonical/policies/regions.json";
import type {
  CollectionSummary,
  CountryLevelIndex,
  CountrySummary,
  RegionSummary,
  Scope,
  SubdivisionFeature,
} from "../domain/types";

type RegionCountry = {
  code?: string;
  countryCode?: string;
  region: string;
  subregion: string;
};

type RegionMatch = {
  countryCodes?: string[];
  region?: string;
  regions?: string[];
  subregion?: string;
};

type RegionDefinition = {
  name: string;
  matches: (country: RegionCountry) => boolean;
};

const REGION_DEFINITIONS: RegionDefinition[] = regionPolicy.definitions.map(
  (definition: { name: string; match: RegionMatch }) => ({
    name: definition.name,
    matches: (country) => {
      const { countryCodes, region, regions, subregion } = definition.match;
      if (countryCodes) {
        return countryCodes.includes(country.countryCode || country.code || "");
      }
      if (regions) {
        return regions.includes(country.region);
      }
      if (region) {
        return country.region === region;
      }
      return country.subregion === subregion;
    },
  }),
);

const COLLECTIONS: Array<{ id: string; name: string; countryCodes: Set<string> }> =
  regionPolicy.collections.map((collection) => ({
    id: collection.id,
    name: collection.name,
    countryCodes: new Set(collection.countryCodes),
  }));

function matchesRegion(regionName: string, country: RegionCountry) {
  const definition = REGION_DEFINITIONS.find(
    (region) => region.name === regionName,
  );

  if (definition) {
    return definition.matches(country);
  }

  return country.region === regionName || country.subregion === regionName;
}

export function buildCountrySummaries(features: SubdivisionFeature[]) {
  const countries = new Map<string, CountrySummary>();

  for (const feature of features) {
    const { countryCode, country, countryRegion, countrySubregion } = feature.properties;
    const region = countryRegion ?? feature.properties.region;
    const subregion = countrySubregion ?? feature.properties.subregion;
    const current = countries.get(countryCode);
    if (current) {
      current.count += 1;
    } else {
      countries.set(countryCode, {
        code: countryCode,
        name: country,
        region,
        subregion,
        entityType: feature.properties.entityType,
        count: 1,
      });
    }
  }

  return [...countries.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Region summaries count each subdivision where it physically belongs, so an
 * overseas unit follows its own region rather than its country's.
 */
export function buildRegionSummaries(features: SubdivisionFeature[]) {
  return REGION_DEFINITIONS.map((definition) => {
    const members = features.filter((feature) => definition.matches(feature.properties));
    return {
      name: definition.name,
      count: members.length,
      countries: new Set(members.map((feature) => feature.properties.countryCode)).size,
    };
  }).filter((region) => region.count > 0);
}

export function buildCollectionSummaries(features: SubdivisionFeature[]): CollectionSummary[] {
  return COLLECTIONS.map((collection) => {
    const members = features.filter((feature) =>
      collection.countryCodes.has(feature.properties.countryCode),
    );
    return {
      id: collection.id,
      name: collection.name,
      count: members.length,
      countries: new Set(members.map((feature) => feature.properties.countryCode)).size,
    };
  }).filter((collection) => collection.count > 0);
}

export function featureInScope(feature: SubdivisionFeature, scope: Scope) {
  if (scope.kind === "world") {
    return true;
  }

  if (scope.kind === "country") {
    return feature.properties.countryCode === scope.value;
  }

  if (scope.kind === "collection") {
    return Boolean(
      COLLECTIONS.find((collection) => collection.id === scope.value)?.countryCodes.has(
        feature.properties.countryCode,
      ),
    );
  }

  return matchesRegion(scope.value, feature.properties);
}

export function scopeKey(scope: Scope) {
  if (scope.kind === "country" && scope.level) {
    return `${scope.kind}:${scope.value}:${scope.level}`;
  }

  return `${scope.kind}:${scope.value}`;
}

export function scopeLevelLabel(scope: Scope, levels: CountryLevelIndex | undefined) {
  if (scope.kind !== "country" || !scope.level) {
    return undefined;
  }

  return levels?.[scope.value]?.levels.find((level) => level.id === scope.level)?.label;
}

export function scopeLabel(scope: Scope, countries: CountrySummary[]) {
  if (scope.kind === "world") {
    return "World";
  }

  if (scope.kind === "region") {
    return scope.value;
  }

  if (scope.kind === "collection") {
    return COLLECTIONS.find((collection) => collection.id === scope.value)?.name || scope.value;
  }

  return countries.find((country) => country.code === scope.value)?.name || scope.value;
}

export function byCountryThenName(a: SubdivisionFeature, b: SubdivisionFeature) {
  return (
    a.properties.country.localeCompare(b.properties.country) ||
    a.properties.name.localeCompare(b.properties.name)
  );
}
