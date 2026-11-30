import type { Geometry } from "geojson";
import type {
  CanonicalRecordDocument,
  NameKind,
  NameOverlay,
  RuntimeNameCandidate,
} from "../../../src/domain/canonical";
import type { RawAdmin1Properties } from "../../../src/domain/types";

export type RuntimeTopologyGeometry = {
  type: string;
  arcs?: unknown;
  coordinates?: unknown;
  id?: string | number;
  properties?: RawAdmin1Properties;
};

export type RuntimeTopology = {
  type: "Topology";
  arcs: unknown;
  transform?: unknown;
  bbox?: unknown;
  objects: Record<
    string,
    {
      type?: string;
      geometries?: RuntimeTopologyGeometry[];
      [key: string]: unknown;
    }
  >;
  metadata?: Record<string, unknown>;
};

export type OvertureSourceSummary = {
  datasets: string[];
  licenses: string[];
  baseRecordIds: string[];
  osmRelationIds: string[];
  latestUpdateTime: string | null;
  propertyLevelSourceCount: number;
  totalSourceCount: number;
};

export type OvertureGeometryVariant = {
  areaId: string;
  variant: "land" | "territorial" | "land-and-territorial";
  class: string | null;
  bbox: {
    xmin: number;
    xmax: number;
    ymin: number;
    ymax: number;
  } | null;
  geometryType: string | null;
  vertexCount: number | null;
  geometrySha256: string;
  sourceSummary: OvertureSourceSummary;
};

export type OvertureDivision = {
  overtureId: string;
  version: number;
  names: {
    primary: string | null;
    common: Record<string, string>;
    rules: Array<{
      value: string | null;
      variant: string | null;
      language: string | null;
      perspectives: unknown;
      between: unknown;
    }>;
    ruleCount: number;
    keptRuleCount: number;
  };
  subtype: string;
  country: string;
  region: string | null;
  adminLevel: number | null;
  class: string | null;
  localType: unknown;
  hierarchies: unknown[];
  parentDivisionId: string | null;
  perspectives: unknown;
  wikidata: string | null;
  bbox: {
    xmin: number;
    xmax: number;
    ymin: number;
    ymax: number;
  } | null;
  sourceSummary: OvertureSourceSummary;
  geometryVariants: OvertureGeometryVariant[];
};

export type OvertureBakeoff = {
  schemaVersion: string;
  source: {
    releaseId: string;
    license: string;
  };
  jurisdictions: Array<{
    id: string;
    selection: {
      countryCodes: string[];
      playableSubtypes: string[];
      adminLevels: number[];
      playable?: Array<{ subtype: string; adminLevel: number; regionCodes?: string[] }>;
      requireRegionCode?: boolean;
      excludeWikidataIds?: string[];
    };
    divisions: OvertureDivision[];
  }>;
};

export type ReleasePin = {
  releaseId: string;
  releaseDate: string;
  schema: {
    calendarVersion: string;
    stacVersion: string | null;
    status: string;
  };
};

export type EditorialOverlayDocument = {
  schemaVersion: string;
  decisions: Array<{
    id: string;
    action: string;
    target: {
      projectId?: string;
      externalIdentifiers?: Array<{ system: string; value: string }>;
    };
    fieldOverrides?: Record<
      string,
      {
        value?: unknown;
        rejectedSourceValue?: unknown;
        reason?: string;
      }
    >;
    names?: NameOverlay;
    review: {
      reason: string;
      reviewedAt: string;
      sourceUrl?: string;
      sourceLicense?: string;
    };
  }>;
};

export type IdentityRegistry = {
  schemaVersion: string;
  countryCode: string;
  reviewedAt: string;
  reason: string;
  identities: Array<{
    projectId: string;
    matchIdentifiers: Array<{
      system: string;
      value: string;
    }>;
    notes?: string;
  }>;
  /** Natural Earth rows that no longer correspond to any current unit. */
  retiredLegacyRows?: Array<{ adm1Code: string; reason: string }>;
};

export type RuntimeAttributionManifest = {
  schemaVersion: "1.0.0";
  runtimeFiles: Array<{
    path: string;
    license: string;
    licenseUrl: string;
    sources: string[];
    attribution: string;
    notes?: string;
  }>;
};

export type CountryMigrationConfig = {
  id: string;
  label: string;
  unitLabel: string;
  legacyCountryCode: string;
  countryCode: string;
  expectedCount: number;
  localLanguages: string[];
  romanizationLanguage?: string;
  legacyLocalNameKind?: NameKind;
  geographicRegions: string[];
  quizCollections: string[];
  requiredEditorialDecisionIds?: string[];
  reviewReason: string;
  geometryPolicy: string;
};

export type CountryComparison = {
  countryCode: string;
  countryLabel: string;
  unitLabel: string;
  releaseId: string;
  legacyCount: number;
  canonicalCount: number;
  isoCrosswalkCount: number;
  wikidataAgreementCount: number;
  wikidataCorrections: Array<{
    code: string;
    legacy: string;
    canonical: string;
    decisionId: string;
  }>;
  overtureGeometryReferenceCount: number;
  canonicalIdsAttached: number;
  runtimeIdChanges: Array<{ code: string; before: string; after: string }>;
  displayNameChanges: Array<{ code: string; before: string; after: string }>;
  acceptedNameKeysAdded: string[];
  acceptedNameKeysRemoved: string[];
  overtureEnglishNameDifferences: Array<{
    code: string;
    legacy: string;
    overture: string;
  }>;
  pendingOvertureNameCount: number;
  arcsSha256Before: string;
  arcsSha256After: string;
  sourceTimestampRange: { earliest: string | null; latest: string | null };
  geometryDecision: "legacy-natural-earth-runtime";
  identityCrosswalks: Array<{
    projectId: string;
    legacyCode: string;
    currentCode: string;
    matchedBy: string;
  }>;
  editorialNameDecisionCount: number;
};

export type CountryVerticalSlice = {
  canonicalDocument: CanonicalRecordDocument;
  comparison: CountryComparison;
  topology: RuntimeTopology;
  runtimeNamesByAdm1Code: Map<string, RuntimeNameCandidate[]>;
};

export type JapanComparison = CountryComparison;
export type JapanVerticalSlice = CountryVerticalSlice;

export type GeoJsonGeometry = Geometry;
