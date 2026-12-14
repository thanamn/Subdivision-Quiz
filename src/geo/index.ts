export type { CountryRegionLookup } from "./topologyTypes";
export {
  assignCountryColorIndices,
  countryAdjacencyFromFeatures,
  preferredCountryColorIndex,
} from "./countryColors";
export { normalizeGuess } from "./normalization";
export { buildNameIndex, hasCompetingLongerName } from "./nameIndex";
export { entityFor, isTerritoryType, type EntityType } from "./entities";
export {
  buildCollectionSummaries,
  buildCountrySummaries,
  buildRegionSummaries,
  byCountryThenName,
  featureInScope,
  scopeKey,
  scopeLabel,
  scopeLevelLabel,
} from "./scope";
export { loadAdmin1Topology } from "./topology";
