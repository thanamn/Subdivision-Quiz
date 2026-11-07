import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";
import {
  buildReplacementSlice,
  type LegacySnapshot,
  type ReplacementConfig,
  type ReplacementSlice,
} from "./replacement";
import type { TopologyLike } from "./geometry";
import type {
  IdentityRegistry,
  OvertureBakeoff,
  ReleasePin,
  RuntimeTopology,
} from "./types";

export const INDONESIA_REPLACEMENT_CONFIG: ReplacementConfig = {
  id: "indonesia",
  label: "Indonesia",
  unitLabel: "provinces",
  legacyCountryCode: "IDN",
  countryCode: "ID",
  countryName: "Indonesia",
  expectedCount: 38,
  expectedLegacyCount: 33,
  localLanguages: ["id"],
  geographicRegions: ["geo-southeast-asia"],
  quizCollections: ["quiz-indonesia-provinces"],
  defaultTypeEn: "Province",
  runtimeIdPrefix: "IDN-OV",
  reviewReason:
    "Indonesia replacement slice: Natural Earth predates the 2022-2024 Papua province creations and North Kalimantan, so the 38 current provinces come from Overture identity, names and balanced land geometry. The 33 surviving provinces keep their legacy runtime IDs.",
  geometryPolicy:
    "Overture land geometry (balanced 1% tier) replaces Natural Earth for the 38 current provinces",
};

export function buildIndonesiaReplacementSlice(inputs: {
  topology: RuntimeTopology;
  countryRegions: CountryRegionLookup;
  bakeoff: OvertureBakeoff;
  release: ReleasePin;
  identityRegistry: IdentityRegistry;
  geometrySnapshot: TopologyLike;
  legacySnapshot: LegacySnapshot;
}): ReplacementSlice {
  return buildReplacementSlice({ ...inputs, config: INDONESIA_REPLACEMENT_CONFIG });
}
