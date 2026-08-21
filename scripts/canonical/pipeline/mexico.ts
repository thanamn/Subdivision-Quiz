import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";
import { buildCountryVerticalSlice } from "./country";
import type {
  CountryMigrationConfig,
  CountryVerticalSlice,
  EditorialOverlayDocument,
  IdentityRegistry,
  OvertureBakeoff,
  ReleasePin,
  RuntimeTopology,
} from "./types";

export const MEXICO_MIGRATION_CONFIG: CountryMigrationConfig = {
  id: "mexico",
  label: "Mexico",
  unitLabel: "federal entities",
  legacyCountryCode: "MEX",
  countryCode: "MX",
  expectedCount: 32,
  localLanguages: ["es"],
  geographicRegions: ["geo-north-america"],
  quizCollections: ["quiz-mexico-federal-entities"],
  requiredEditorialDecisionIds: ["editorial-mx-cdmx-answer-policy-v1"],
  reviewReason:
    "Mexico vertical slice: Overture identity and names reviewed against the legacy runtime; the Mexico City code transition is crosswalked explicitly and Natural Earth geometry remains the runtime fallback.",
  geometryPolicy:
    "Natural Earth legacy geometry retained pending Overture land/territorial review",
};

export function buildMexicoVerticalSlice(inputs: {
  topology: RuntimeTopology;
  countryRegions: CountryRegionLookup;
  bakeoff: OvertureBakeoff;
  release: ReleasePin;
  overlays: EditorialOverlayDocument;
  identityRegistry: IdentityRegistry;
}): CountryVerticalSlice {
  return buildCountryVerticalSlice({
    ...inputs,
    config: MEXICO_MIGRATION_CONFIG,
  });
}
