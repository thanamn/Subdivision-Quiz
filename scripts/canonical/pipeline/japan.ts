import { buildCountryVerticalSlice } from "./country";
import type {
  CountryMigrationConfig,
  EditorialOverlayDocument,
  IdentityRegistry,
  JapanVerticalSlice,
  OvertureBakeoff,
  ReleasePin,
  RuntimeTopology,
} from "./types";
import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";

export { stripCanonicalRuntimeMetadata } from "./country";

export const JAPAN_MIGRATION_CONFIG: CountryMigrationConfig = {
  id: "japan",
  label: "Japan",
  unitLabel: "prefectures",
  legacyCountryCode: "JPN",
  countryCode: "JP",
  expectedCount: 47,
  localLanguages: ["ja"],
  romanizationLanguage: "ja-Latn",
  legacyLocalNameKind: "romanization",
  geographicRegions: ["geo-east-asia"],
  quizCollections: ["quiz-japan-prefectures"],
  reviewReason:
    "Japan vertical slice: Overture identity and names reviewed against the legacy runtime; Natural Earth geometry remains the runtime fallback pending geometry-variant review.",
  geometryPolicy:
    "Natural Earth legacy geometry retained pending Overture land/territorial review",
};

export function buildJapanVerticalSlice(inputs: {
  topology: RuntimeTopology;
  countryRegions: CountryRegionLookup;
  bakeoff: OvertureBakeoff;
  release: ReleasePin;
  overlays: EditorialOverlayDocument;
  identityRegistry: IdentityRegistry;
}): JapanVerticalSlice {
  return buildCountryVerticalSlice({
    ...inputs,
    config: JAPAN_MIGRATION_CONFIG,
  });
}
