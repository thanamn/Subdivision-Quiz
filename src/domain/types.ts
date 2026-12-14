import type { Feature, Geometry } from "geojson";
import type { RuntimeNameCandidate } from "./canonical";

export type RawAdmin1Properties = {
  adm1_code?: string;
  adm0_a3?: string;
  iso_a2?: string;
  admin?: string;
  geonunit?: string;
  name?: string;
  name_en?: string;
  name_alt?: string;
  name_local?: string;
  name_ar?: string;
  name_bn?: string;
  name_de?: string;
  name_el?: string;
  name_es?: string;
  name_fa?: string;
  name_fr?: string;
  name_he?: string;
  name_hi?: string;
  name_hu?: string;
  name_id?: string;
  name_it?: string;
  name_ja?: string;
  name_ko?: string;
  name_nl?: string;
  name_pl?: string;
  name_pt?: string;
  name_ru?: string;
  name_sv?: string;
  name_tr?: string;
  name_uk?: string;
  name_ur?: string;
  name_vi?: string;
  name_zh?: string;
  name_zht?: string;
  native_names?: Array<{
    display?: boolean;
    lang: string;
    name: string;
  }>;
  gn_name?: string;
  type?: string;
  type_en?: string;
  region?: string;
  longitude?: number;
  latitude?: number;
  postal?: string;
  iso_3166_2?: string;
  wikidataid?: string;
  canonical_id?: string;
  overture_id?: string;
  canonical_source_release?: string;
  canonical_wikidata_id?: string;
  canonical_names?: RuntimeNameCandidate[];
  /** Region overrides baked in by the build for units that follow their physical region. */
  geo_region?: string;
  geo_subregion?: string;
};

export type NativeName = {
  display?: boolean;
  lang: string;
  name: string;
};

export type SubdivisionMedia = {
  attributionRequired?: boolean;
  artist?: string;
  commonsUrl: string;
  credit?: string;
  file: string;
  fullImageUrl?: string;
  imageUrl: string;
  kind: "flag" | "emblem";
  licenseShortName?: string;
  licenseUrl?: string;
};

export type SubdivisionMediaLookup = Record<string, SubdivisionMedia>;

export type SubdivisionMediaData = {
  media?: SubdivisionMediaLookup;
};

export type SubdivisionProperties = {
  id: string;
  canonicalId?: string;
  adm1Code: string;
  countryCode: string;
  countryIso2?: string;
  country: string;
  region: string;
  subregion: string;
  /** The country's own region, unaffected by per-unit overrides. */
  countryRegion?: string;
  countrySubregion?: string;
  /** Sovereign state, limited-recognition state, territory, or other special area. */
  entityType?: "sovereign" | "limited-recognition" | "territory" | "other";
  name: string;
  localNames: string[];
  nativeNames: NativeName[];
  type: string;
  typeEn: string;
  code?: string;
  wikidataId?: string;
  overtureId?: string;
  canonicalSourceRelease?: string;
  canonicalWikidataId?: string;
  postal?: string;
  longitude?: number;
  latitude?: number;
  aliases: string[];
  nameCandidates?: RuntimeNameCandidate[];
  colorIndex: number;
};

export type SubdivisionFeature = Feature<Geometry, SubdivisionProperties>;

export type Scope =
  | { kind: "world"; value: "world" }
  | { kind: "region"; value: string }
  | { kind: "collection"; value: string }
  | { kind: "country"; value: string; level?: string };

export type CountryLevel = {
  id: string;
  label: string;
  unitLabel: string;
  count: number;
  default?: boolean;
  chunk?: string;
};

export type CountryLevelIndex = Record<
  string,
  {
    defaultLevelId: string;
    levels: CountryLevel[];
  }
>;

export type CountrySummary = {
  code: string;
  name: string;
  region: string;
  subregion: string;
  entityType?: "sovereign" | "limited-recognition" | "territory" | "other";
  count: number;
};

export type CollectionSummary = {
  id: string;
  name: string;
  count: number;
  countries: number;
};

export type RegionSummary = {
  name: string;
  count: number;
  countries: number;
};
