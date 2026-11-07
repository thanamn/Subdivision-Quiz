import {
  classifyNameCandidateKind,
  validateTypedNames,
  type CanonicalRecord,
  type CanonicalRecordDocument,
  type ExternalIdentifier,
  type NameKind,
  type RuntimeNameCandidate,
  type SourceReference,
  type TypedNameCandidate,
} from "../../../src/domain/canonical";
import type { RawAdmin1Properties } from "../../../src/domain/types";
import { DISPLAY_NAME_OVERRIDES } from "../../../src/geo/overrides/displayNames";
import { buildNameIndex } from "../../../src/geo/nameIndex";
import { normalizeGuess } from "../../../src/geo/normalization";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";
import {
  replaceCountryGeometries,
  type ReplacementItem,
  type TopologyLike,
} from "./geometry";
import {
  naturalEarthSourceReference,
  projectReference as sharedProjectReference,
  recordMigration,
  scriptFor,
} from "./shared";
import type {
  IdentityRegistry,
  OvertureBakeoff,
  OvertureDivision,
  ReleasePin,
  RuntimeTopology,
} from "./types";

const REVIEWED_AT = "2026-11-08";

export type ReplacementConfig = {
  id: string;
  label: string;
  unitLabel: string;
  legacyCountryCode: string;
  countryCode: string;
  countryName: string;
  expectedCount: number;
  expectedLegacyCount: number;
  /** Prefixes removed from English display names ("Municipality of Ohrid" -> "Ohrid"). */
  displayNameStripPrefixes?: string[];
  /**
   * Show the current English name instead of the legacy display name. Used when
   * the legacy row only shares an identity with a unit that has since been merged.
   */
  preferSourceDisplayName?: boolean;
  /** Use Overture's local type ("province") instead of the legacy row's type. */
  preferSourceType?: boolean;
  localLanguages: string[];
  geographicRegions: string[];
  quizCollections: string[];
  defaultTypeEn: string;
  runtimeIdPrefix: string;
  reviewReason: string;
  geometryPolicy: string;
};

export type LegacySnapshot = {
  features: Array<{
    adm1Code: string;
    displayName: string;
    acceptedAnswers: string[];
    properties: RawAdmin1Properties;
  }>;
};

/** Reviewed editorial names and Wikidata labels, joined to units by Wikidata ID. */
export type SupplementUnit = {
  iso?: string;
  wikidata: string;
  labelEn: string;
  displayName?: string;
  aliases?: string[];
  typeEn?: string;
};

export type Supplement = {
  schemaVersion: string;
  sourceId: "wikidata";
  license: string;
  retrievedAt: string;
  sourceUrl: string;
  reason: string;
  units: SupplementUnit[];
};

export type ReplacementComparison = {
  countryCode: string;
  countryLabel: string;
  unitLabel: string;
  releaseId: string;
  legacyCount: number;
  canonicalCount: number;
  preservedRuntimeIds: number;
  newUnits: Array<{ projectId: string; runtimeId: string; iso?: string; name: string }>;
  retiredLegacy: Array<{ adm1Code: string; displayName: string; reason: string }>;
  displayNameChanges: Array<{ runtimeId: string; before: string; after: string }>;
  acceptedAnswersRemoved: string[];
  acceptedAnswersAdded: number;
  removedLegacyFeatures: number;
  addedArcs: number;
  droppedRings: number;
  placeholderFeatures: number;
  sourceTimestampRange: { earliest: string | null; latest: string | null };
};

export type ReplacementSlice = {
  /** The merged geometries, so the same units can be re-emitted on another grid (country chunks). */
  items: ReplacementItem[];
  canonicalDocument: CanonicalRecordDocument;
  comparison: ReplacementComparison;
  topology: RuntimeTopology;
};

type AreaVariant = {
  areaId: string;
  variant: "land" | "territorial" | "land-and-territorial" | "unrecorded";
  bbox?: [number, number, number, number];
  geometryType?: string;
  vertexCount?: number;
  sha256?: string;
};

/** A current unit, whichever source supplied its names. */
type Unit = {
  iso?: string;
  overtureId: string;
  wikidata?: string;
  primary: string | null;
  commonEnglish?: string;
  /** True when Overture itself supplied the English name. */
  overtureEnglish?: boolean;
  commonLocal: Record<string, string>;
  rules: OvertureDivision["names"]["rules"];
  osmRelationIds: string[];
  parentDivisionId: string | null;
  latestUpdateTime: string | null;
  localTypeEn?: string;
  variants: AreaVariant[];
  supplement?: SupplementUnit;
};

function overtureReference(unit: Unit, releaseId: string, propertyPath?: string): SourceReference {
  return {
    sourceId: "overture-divisions",
    release: releaseId,
    recordId: unit.overtureId,
    propertyPath,
    ...(unit.latestUpdateTime ? { sourceTimestamp: unit.latestUpdateTime } : {}),
    retrievedAt: REVIEWED_AT,
  };
}

function wikidataReference(
  supplement: Supplement,
  unit: SupplementUnit,
  propertyPath: string,
): SourceReference {
  return {
    sourceId: "wikidata",
    recordId: unit.wikidata,
    propertyPath,
    url: supplement.sourceUrl,
    retrievedAt: supplement.retrievedAt,
  };
}

function naturalEarthReference(adm1Code: string, propertyPath?: string): SourceReference {
  return naturalEarthSourceReference(adm1Code, propertyPath, REVIEWED_AT);
}

function projectReference(propertyPath?: string): SourceReference {
  return sharedProjectReference(propertyPath, REVIEWED_AT);
}

function isoTail(iso: string) {
  return iso.slice(iso.lastIndexOf("-") + 1);
}

function titleCase(value: string) {
  return value.replace(/(^|\s)(\p{Letter})/gu, (_, space, letter) => space + letter.toUpperCase());
}

function matchesIdentifier(
  identifier: IdentityRegistry["identities"][number]["matchIdentifiers"][number],
  unit: Unit,
) {
  switch (identifier.system) {
    case "iso-3166-2":
      return unit.iso === identifier.value;
    case "overture-gers":
      return unit.overtureId === identifier.value;
    case "wikidata":
      return unit.wikidata === identifier.value;
    default:
      return false;
  }
}

function divisionIsPlayable(
  division: OvertureDivision,
  selection: OvertureBakeoff["jurisdictions"][number]["selection"],
) {
  if (division.wikidata && selection.excludeWikidataIds?.includes(division.wikidata)) {
    return false;
  }
  if (selection.requireRegionCode && !division.region) {
    return false;
  }

  if (selection.playable?.length) {
    return selection.playable.some(
      (pair) =>
        pair.subtype === division.subtype &&
        pair.adminLevel === division.adminLevel &&
        (!pair.regionCodes?.length ||
          (division.region !== null && pair.regionCodes.includes(division.region))),
    );
  }

  return (
    selection.playableSubtypes.includes(division.subtype) &&
    division.adminLevel !== null &&
    selection.adminLevels.includes(division.adminLevel)
  );
}

function unitsFromBakeoff(
  config: ReplacementConfig,
  bakeoff: OvertureBakeoff,
  chosenAreaIds: Map<string, string>,
) {
  const jurisdiction = bakeoff.jurisdictions.find((item) => item.id === config.id);
  if (!jurisdiction) {
    throw new Error(`The retained extract does not contain the ${config.label} jurisdiction.`);
  }

  const units = jurisdiction.divisions
    .filter(
      (division) =>
        division.country === config.countryCode ||
        jurisdiction.selection.countryCodes.includes(division.country),
    )
    .filter((division) => divisionIsPlayable(division, jurisdiction.selection))
    .map((division): Unit => {
      const localType =
        division.localType && typeof division.localType === "object"
          ? (division.localType as Record<string, unknown>).en
          : undefined;
      const unit: Unit = {
        iso: division.region || undefined,
        overtureId: division.overtureId,
        wikidata: division.wikidata || undefined,
        primary: division.names.primary,
        commonEnglish: division.names.common.en,
        overtureEnglish: Boolean(division.names.common.en),
        commonLocal: Object.fromEntries(
          config.localLanguages.flatMap((language) =>
            division.names.common[language] ? [[language, division.names.common[language]]] : [],
          ),
        ),
        rules: division.names.rules,
        osmRelationIds: division.sourceSummary.osmRelationIds,
        parentDivisionId: division.parentDivisionId,
        latestUpdateTime: division.sourceSummary.latestUpdateTime,
        localTypeEn: typeof localType === "string" ? titleCase(localType) : undefined,
        variants: division.geometryVariants.map(
          (geometry): AreaVariant => ({
            areaId: geometry.areaId,
            variant: geometry.variant,
            ...(geometry.bbox
              ? {
                  bbox: [
                    geometry.bbox.xmin,
                    geometry.bbox.ymin,
                    geometry.bbox.xmax,
                    geometry.bbox.ymax,
                  ] as [number, number, number, number],
                }
              : {}),
            ...(geometry.geometryType ? { geometryType: geometry.geometryType } : {}),
            ...(geometry.vertexCount === null ? {} : { vertexCount: geometry.vertexCount }),
            sha256: geometry.geometrySha256,
          }),
        ),
      };
      const chosen = chosenAreaIds.get(unit.overtureId);
      if (chosen && !unit.variants.some((variant) => variant.areaId === chosen)) {
        throw new Error(
          `${unitLabel(unit)}: retained geometry is not a recorded Overture variant.`,
        );
      }
      return unit;
    });

  // A region code inherited from a parent (Philippine provinces carry their
  // region's code) does not identify the unit, so only unique codes are kept.
  const isoCounts = new Map<string, number>();
  for (const unit of units) {
    if (unit.iso) {
      isoCounts.set(unit.iso, (isoCounts.get(unit.iso) || 0) + 1);
    }
  }
  for (const unit of units) {
    if (unit.iso && (isoCounts.get(unit.iso) || 0) > 1) {
      unit.iso = undefined;
    }
  }

  return units;
}

/** Reviewed editorial names and Wikidata labels, joined to units by Wikidata ID. */
function applySupplement(units: Unit[], supplement: Supplement | undefined, config: ReplacementConfig) {
  if (!supplement) {
    return units;
  }

  const byWikidata = new Map(supplement.units.map((entry) => [entry.wikidata, entry]));
  if (byWikidata.size !== supplement.units.length) {
    throw new Error(`${config.label} supplement repeats a Wikidata ID.`);
  }

  const matched = new Set<string>();
  for (const unit of units) {
    const entry = unit.wikidata ? byWikidata.get(unit.wikidata) : undefined;
    if (!entry) {
      continue;
    }
    matched.add(entry.wikidata);
    unit.supplement = entry;
    unit.commonEnglish = unit.commonEnglish || entry.labelEn;
  }

  const unmatched = supplement.units.filter((entry) => !matched.has(entry.wikidata));
  if (unmatched.length) {
    throw new Error(
      `${config.label} supplement entries match no current unit: ${unmatched
        .map((entry) => entry.wikidata)
        .join(", ")}`,
    );
  }

  return units;
}

/**
 * Some Overture primary names list several scripts in one string ("Fès-Meknès ⴼⴰⵙ-ⵎⴽⵏⴰⵙ فاس-مكناس").
 * When no English name exists, show the leading Latin part; the full string stays an
 * accepted answer through the official-name candidate.
 */
function latinDisplayName(name: string) {
  const cleaned = name.replace(/`/g, "'");
  const tokens = cleaned.split(/\s+/);
  const firstOtherScript = tokens.findIndex(
    (token) => /\p{L}/u.test(token) && !/^[\p{Script=Latin}\p{M}\p{P}\p{N}]+$/u.test(token),
  );
  if (firstOtherScript <= 0) {
    return cleaned;
  }
  return tokens.slice(0, firstOtherScript).join(" ").replace(/[\s/|·–-]+$/u, "") || cleaned;
}

function unitLabel(unit: Unit) {
  return unit.iso || unit.wikidata || unit.overtureId;
}

function unitKey(unit: Unit) {
  return unit.iso ? isoTail(unit.iso) : unit.wikidata || unit.overtureId.slice(0, 8);
}

/**
 * Typed names are unique up to spacing and punctuation, so "Beni Shangul" folds into
 * "Benishangul". The spelling the quiz used to accept must not vanish with it, so the
 * folded spellings are kept here and emitted as runtime answers.
 */
/**
 * Natural Earth sometimes lists the country's own name as an alias of one of its regions
 * ("Denmark" for the Capital Region). That is not an answer for the region.
 */
function isCountryNameAlias(value: string, displayName: string, config: ReplacementConfig) {
  const country = normalizeGuess(config.countryName);
  return normalizeGuess(value) === country && normalizeGuess(displayName) !== country;
}

const spellingVariants = new WeakMap<TypedNameCandidate, string[]>();

function buildNames({
  unit,
  legacy,
  displayName,
  config,
  releaseId,
  supplement,
  identifiers,
  postal,
}: {
  unit: Unit;
  legacy?: LegacySnapshot["features"][number];
  displayName: string;
  config: ReplacementConfig;
  releaseId: string;
  supplement?: Supplement;
  identifiers: ExternalIdentifier[];
  postal?: string;
}) {
  const names = new Map<string, TypedNameCandidate>();
  const context = { identifiers, postalCodes: postal ? [postal] : [] };
  const englishReference = (): SourceReference =>
    supplement && unit.supplement && !unit.overtureEnglish
      ? wikidataReference(supplement, unit.supplement, "/labels/en")
      : overtureReference(unit, releaseId, "/names/common/en");
  const add = (candidate: TypedNameCandidate) => {
    // Same identity as validateTypedNames: spacing and punctuation never make a new name.
    const key = [
      normalizeGuess(candidate.value).replace(/\s+/g, ""),
      candidate.language || "",
      candidate.kind,
    ].join("|");
    const existing = names.get(key);
    if (!existing) {
      names.set(key, candidate);
      return;
    }
    const merged = {
      ...existing,
      acceptedAsAnswer: existing.acceptedAsAnswer || candidate.acceptedAsAnswer,
      displayEligible: existing.displayEligible || candidate.displayEligible,
      provenance: [...existing.provenance, ...candidate.provenance],
    };
    const known = spellingVariants.get(existing) || [];
    const variants = [...known];
    if (
      candidate.acceptedAsAnswer &&
      normalizeGuess(candidate.value) !== normalizeGuess(existing.value) &&
      !variants.some((value) => normalizeGuess(value) === normalizeGuess(candidate.value))
    ) {
      variants.push(candidate.value);
    }
    if (variants.length) {
      spellingVariants.set(merged, variants);
    }
    names.set(key, merged);
  };

  add({
    value: displayName,
    language: "en",
    script: scriptFor(displayName),
    kind: "canonical",
    acceptedAsAnswer: true,
    displayEligible: true,
    provenance: [
      unit.supplement?.displayName
        ? projectReference("/names/display")
        : legacy
          ? naturalEarthReference(legacy.adm1Code, "/name_en")
          : englishReference(),
    ],
  });

  if (unit.commonEnglish) {
    add({
      value: unit.commonEnglish,
      language: "en",
      script: scriptFor(unit.commonEnglish),
      kind: "common",
      acceptedAsAnswer: true,
      displayEligible: false,
      provenance: [englishReference()],
    });
  }

  for (const alias of unit.supplement?.aliases || []) {
    add({
      value: alias,
      language: "en",
      script: scriptFor(alias),
      kind: "alternate",
      acceptedAsAnswer: true,
      displayEligible: false,
      provenance: [projectReference("/names/aliases")],
    });
  }

  if (unit.primary) {
    add({
      value: unit.primary,
      language: config.localLanguages[0],
      script: scriptFor(unit.primary),
      kind: "official",
      acceptedAsAnswer: true,
      displayEligible: false,
      provenance: [overtureReference(unit, releaseId, "/names/primary")],
    });
  }

  for (const [language, value] of Object.entries(unit.commonLocal)) {
    add({
      value,
      language,
      script: scriptFor(value),
      kind: "common",
      acceptedAsAnswer: true,
      displayEligible: false,
      provenance: [overtureReference(unit, releaseId, `/names/common/${language}`)],
    });
  }

  // A short real name ("Ig") must not be reclassified as a code just because the
  // legacy row listed it; the display name and Overture primary already carry it.
  const ownNames = new Set(
    [displayName, unit.primary, unit.commonEnglish]
      .filter((value): value is string => Boolean(value))
      .map((value) => normalizeGuess(value)),
  );
  for (const value of legacy?.acceptedAnswers || []) {
    if (ownNames.has(normalizeGuess(value)) || isCountryNameAlias(value, displayName, config)) {
      continue;
    }
    add({
      value,
      language: "en",
      script: scriptFor(value),
      kind: classifyNameCandidateKind(value, "alternate", context),
      acceptedAsAnswer: true,
      displayEligible: false,
      provenance: [naturalEarthReference(legacy!.adm1Code, "/names")],
    });
  }

  for (const rule of unit.rules) {
    if (!rule.value) {
      continue;
    }
    add({
      value: rule.value,
      ...(rule.language ? { language: rule.language } : {}),
      script: scriptFor(rule.value),
      kind: "alternate" as NameKind,
      acceptedAsAnswer: false,
      displayEligible: false,
      provenance: [overtureReference(unit, releaseId, "/names/rules")],
    });
  }

  const result = [...names.values()];
  const issues = validateTypedNames(result);
  if (issues.length) {
    throw new Error(`${unitLabel(unit)}: invalid canonical names: ${issues.join("; ")}`);
  }
  return result;
}

/**
 * Proposes the project-owned identity registry for a country that has none yet.
 * Each current unit gets a stable project ID and is cross-referenced to the
 * Natural Earth row it replaces, matched by Wikidata, then ISO code, then an
 * unambiguous name. Unmatched legacy rows are retired with a reason. The
 * result is a starting point for review, never regenerated over an existing
 * registry because project IDs must stay stable.
 */
export function bootstrapIdentityRegistry({
  config,
  bakeoff,
  geometrySnapshot,
  legacySnapshot,
  supplement,
  reviewedAt,
}: {
  config: ReplacementConfig;
  bakeoff: OvertureBakeoff;
  geometrySnapshot: TopologyLike;
  legacySnapshot: LegacySnapshot;
  supplement?: Supplement;
  reviewedAt: string;
}): IdentityRegistry {
  const geometryObject = Object.values(geometrySnapshot.objects)[0];
  const chosenAreaIds = new Map(
    (geometryObject.geometries || []).map((geometry) => [
      geometry.properties?.division_id as string,
      geometry.properties?.id as string,
    ]),
  );
  const units = applySupplement(unitsFromBakeoff(config, bakeoff, chosenAreaIds), supplement, config);
  if (units.length !== config.expectedCount) {
    throw new Error(
      `${config.label} policy expects ${config.expectedCount} current units; the extract has ${units.length}.`,
    );
  }

  const nameKey = (value: string) => normalizeGuess(value).replace(/[^\p{Letter}\p{Number}]+/gu, "");
  const stripped = (name: string) =>
    (config.displayNameStripPrefixes || []).reduce(
      (current, prefix) => (current.startsWith(prefix) ? current.slice(prefix.length) : current),
      name,
    );
  const legacyFor = new Map<string, LegacySnapshot["features"][number]>();
  const taken = new Set<string>();
  const claim = (unit: Unit, legacy: LegacySnapshot["features"][number] | undefined) => {
    if (legacy && !taken.has(legacy.adm1Code) && !legacyFor.has(unit.overtureId)) {
      taken.add(legacy.adm1Code);
      legacyFor.set(unit.overtureId, legacy);
    }
  };

  for (const unit of units) {
    const hits = legacySnapshot.features.filter(
      (legacy) => unit.wikidata && legacy.properties.wikidataid === unit.wikidata,
    );
    if (hits.length === 1) {
      claim(unit, hits[0]);
    }
  }
  for (const unit of units) {
    const hits = legacySnapshot.features.filter(
      (legacy) => unit.iso && legacy.properties.iso_3166_2 === unit.iso && !taken.has(legacy.adm1Code),
    );
    if (!legacyFor.has(unit.overtureId) && hits.length === 1) {
      claim(unit, hits[0]);
    }
  }
  for (const unit of units) {
    if (legacyFor.has(unit.overtureId)) {
      continue;
    }
    const keys = [unit.commonEnglish, unit.primary]
      .filter((value): value is string => Boolean(value))
      .map((value) => nameKey(stripped(value)));
    const hits = legacySnapshot.features.filter(
      (legacy) =>
        !taken.has(legacy.adm1Code) &&
        [legacy.displayName, legacy.properties.name_en, ...legacy.acceptedAnswers]
          .filter((value): value is string => Boolean(value))
          .some((value) => keys.includes(nameKey(value))),
    );
    if (hits.length === 1) {
      claim(unit, hits[0]);
    }
  }

  const cc = config.countryCode.toLowerCase();
  const identities = units
    .map((unit) => {
      const legacy = legacyFor.get(unit.overtureId);
      return {
        projectId: `sq-subdivision-${cc}-${unitKey(unit).toLowerCase()}`,
        matchIdentifiers: [
          { system: "overture-gers" as const, value: unit.overtureId },
          ...(unit.iso ? [{ system: "iso-3166-2" as const, value: unit.iso }] : []),
          ...(unit.wikidata ? [{ system: "wikidata" as const, value: unit.wikidata }] : []),
          ...(legacy ? [{ system: "natural-earth-adm1" as const, value: legacy.adm1Code }] : []),
        ],
      };
    })
    .sort((a, b) => a.projectId.localeCompare(b.projectId));
  const duplicate = identities.find(
    (identity, index) => identities.findIndex((other) => other.projectId === identity.projectId) !== index,
  );
  if (duplicate) {
    throw new Error(`${config.label} would assign ${duplicate.projectId} twice.`);
  }

  const retiredLegacyRows = legacySnapshot.features
    .filter((legacy) => !taken.has(legacy.adm1Code))
    .map((legacy) => ({
      adm1Code: legacy.adm1Code,
      reason: `Natural Earth row is a different level or has no counterpart among the ${config.expectedCount} current ${config.unitLabel}. (legacy name: ${legacy.displayName})`,
    }))
    .sort((a, b) => a.adm1Code.localeCompare(b.adm1Code));

  return {
    schemaVersion: "1.0.0",
    countryCode: config.countryCode,
    reviewedAt,
    reason: `Project-owned ${config.label} first-level identities from Overture ${bakeoff.source.releaseId}. Legacy Natural Earth rows are cross-referenced where the same Wikidata unit (or ISO code) survives; the rest are retired explicitly. Upstream refreshes must crosswalk to these IDs.`,
    identities,
    retiredLegacyRows,
  } as IdentityRegistry;
}

export function buildReplacementSlice({
  config,
  topology,
  countryRegions,
  bakeoff,
  release,
  identityRegistry,
  geometrySnapshot,
  legacySnapshot,
  supplement,
}: {
  config: ReplacementConfig;
  topology: RuntimeTopology;
  countryRegions: CountryRegionLookup;
  bakeoff: OvertureBakeoff;
  release: ReleasePin;
  identityRegistry: IdentityRegistry;
  geometrySnapshot: TopologyLike;
  legacySnapshot: LegacySnapshot;
  supplement?: Supplement;
}): ReplacementSlice {
  if (bakeoff.source.releaseId !== release.releaseId) {
    throw new Error(
      `Bake-off release ${bakeoff.source.releaseId} does not match pin ${release.releaseId}`,
    );
  }
  const geometryObject = Object.values(geometrySnapshot.objects)[0];
  const geometryByDivision = new Map(
    (geometryObject.geometries || []).map((geometry) => [
      geometry.properties?.division_id as string,
      geometry,
    ]),
  );
  const chosenAreaIds = new Map(
    [...geometryByDivision].map(([divisionId, geometry]) => [
      divisionId,
      geometry.properties?.id as string,
    ]),
  );
  const units = applySupplement(
    unitsFromBakeoff(config, bakeoff, chosenAreaIds),
    supplement,
    config,
  );

  const retired = new Map(
    (identityRegistry.retiredLegacyRows || []).map((row) => [row.adm1Code, row.reason]),
  );
  if (
    units.length !== config.expectedCount ||
    identityRegistry.identities.length !== config.expectedCount ||
    legacySnapshot.features.length !== config.expectedLegacyCount
  ) {
    throw new Error(
      `${config.label} policy expects ${config.expectedCount} current units (${config.expectedLegacyCount} legacy); found current=${units.length}, registry=${identityRegistry.identities.length}, legacy=${legacySnapshot.features.length}`,
    );
  }

  const legacyByCode = new Map(legacySnapshot.features.map((item) => [item.adm1Code, item]));
  const usedLegacy = new Set<string>();
  const usedUnits = new Set<string>();

  const items: ReplacementItem[] = [];
  const records: CanonicalRecord[] = [];
  const newUnits: ReplacementComparison["newUnits"] = [];
  const displayNameChanges: ReplacementComparison["displayNameChanges"] = [];
  let preservedRuntimeIds = 0;

  for (const identity of identityRegistry.identities) {
    const matched = units.filter((unit) =>
      identity.matchIdentifiers.some((identifier) => matchesIdentifier(identifier, unit)),
    );
    if (matched.length !== 1) {
      throw new Error(
        `${config.label} identity ${identity.projectId} matched ${matched.length} current units.`,
      );
    }
    const unit = matched[0];
    if (usedUnits.has(unit.overtureId)) {
      throw new Error(`${config.label} identity registry reuses ${unit.overtureId}.`);
    }
    usedUnits.add(unit.overtureId);

    const legacyIds = identity.matchIdentifiers
      .filter((identifier) => identifier.system === "natural-earth-adm1")
      .map((identifier) => identifier.value);
    if (legacyIds.length > 1) {
      throw new Error(`${identity.projectId} lists more than one legacy row.`);
    }
    const legacy = legacyIds.length ? legacyByCode.get(legacyIds[0]) : undefined;
    if (legacyIds.length && !legacy) {
      throw new Error(`${identity.projectId} references missing legacy row ${legacyIds[0]}.`);
    }
    if (legacy) {
      if (retired.has(legacy.adm1Code)) {
        throw new Error(`${legacy.adm1Code} is both matched and retired.`);
      }
      usedLegacy.add(legacy.adm1Code);
      preservedRuntimeIds += 1;
    }

    const sourceGeometry = geometryByDivision.get(unit.overtureId);
    if (!sourceGeometry) {
      throw new Error(`No retained geometry for ${unitLabel(unit)} (${unit.overtureId}).`);
    }
    const chosenAreaId = sourceGeometry.properties?.id as string | undefined;
    const wikidata = unit.wikidata || legacy?.properties.wikidataid || undefined;
    const english =
      unit.commonEnglish || (unit.primary ? latinDisplayName(unit.primary) : unitLabel(unit));
    const legacyDisplay = legacy
      ? DISPLAY_NAME_OVERRIDES[legacy.adm1Code] || legacy.properties.name_en || legacy.displayName
      : undefined;
    const strippedEnglish =
      (config.displayNameStripPrefixes || []).reduce(
        (name, prefix) => (name.startsWith(prefix) ? name.slice(prefix.length) : name),
        english,
      ) || english;
    const displayName =
      unit.supplement?.displayName ||
      (config.preferSourceDisplayName ? strippedEnglish : legacyDisplay) ||
      strippedEnglish;
    const runtimeId = legacy?.adm1Code || `${config.runtimeIdPrefix}-${unitKey(unit)}`;
    const typeEn =
      unit.supplement?.typeEn ||
      (config.preferSourceType ? unit.localTypeEn : undefined) ||
      legacy?.properties.type_en ||
      unit.localTypeEn ||
      config.defaultTypeEn;
    if (legacy && displayName !== legacy.displayName) {
      displayNameChanges.push({
        runtimeId,
        before: legacy.displayName,
        after: displayName,
      });
    }

    const identifiers: ExternalIdentifier[] = [
      { system: "overture-gers", value: unit.overtureId },
      ...(unit.iso ? [{ system: "iso-3166-2" as const, value: unit.iso }] : []),
      ...(wikidata ? [{ system: "wikidata" as const, value: wikidata }] : []),
      ...unit.osmRelationIds.map((value) => ({ system: "osm-relation" as const, value })),
      ...(legacy ? [{ system: "natural-earth-adm1" as const, value: legacy.adm1Code }] : []),
    ];
    const names = buildNames({
      unit,
      legacy,
      displayName,
      config,
      releaseId: release.releaseId,
      supplement,
      identifiers,
      postal: legacy?.properties.postal,
    });
    const seenRuntimeNames = new Set<string>();
    const runtimeNames: RuntimeNameCandidate[] = names
      .filter((name) => {
        const key = normalizeGuess(name.value);
        if (!name.acceptedAsAnswer || seenRuntimeNames.has(key)) {
          return false;
        }
        seenRuntimeNames.add(key);
        return true;
      })
      .flatMap((name) => [
        {
          value: name.value,
          ...(name.language ? { language: name.language } : {}),
          ...(name.script ? { script: name.script } : {}),
          kind: name.kind,
          acceptedAsAnswer: true,
          displayEligible: name.displayEligible,
        },
        // spellings that differ only in spacing keep working as answers
        ...(spellingVariants.get(name) || [])
          .filter((value) => !seenRuntimeNames.has(normalizeGuess(value)))
          .map((value) => {
            seenRuntimeNames.add(normalizeGuess(value));
            return {
              value,
              ...(name.language ? { language: name.language } : {}),
              ...(scriptFor(value) ? { script: scriptFor(value) } : {}),
              kind: name.kind,
              acceptedAsAnswer: true,
              displayEligible: false,
            };
          }),
      ]);

    items.push({
      sourceGeometry,
      properties: {
        adm1_code: runtimeId,
        adm0_a3: config.legacyCountryCode,
        iso_a2: config.countryCode,
        admin: legacy?.properties.admin || config.countryName,
        geonunit: legacy?.properties.geonunit || config.countryName,
        name: legacy?.properties.name || unit.primary || english,
        name_en: displayName,
        name_alt: legacy?.properties.name_alt,
        name_local: legacy?.properties.name_local,
        gn_name: legacy?.properties.gn_name,
        type: legacy?.properties.type || typeEn,
        type_en: typeEn,
        postal: legacy?.properties.postal,
        iso_3166_2: unit.iso,
        wikidataid: wikidata,
        // translations the legacy build already enriched (Canadian French, say) stay attached
        ...(legacy?.properties.native_names?.length
          ? { native_names: legacy.properties.native_names }
          : {}),
        longitude: legacy?.properties.longitude,
        latitude: legacy?.properties.latitude,
        canonical_id: identity.projectId,
        overture_id: unit.overtureId,
        canonical_source_release: release.releaseId,
        canonical_wikidata_id: wikidata,
        canonical_names: runtimeNames,
      },
    });
    if (!legacy) {
      newUnits.push({ projectId: identity.projectId, runtimeId, iso: unit.iso, name: displayName });
    }

    const overtureRef = overtureReference(unit, release.releaseId);
    const geometryReferences: NonNullable<CanonicalRecord["geometryReferences"]> = [
      ...unit.variants.map((variant) => ({
        id: `overture-division-area:${variant.areaId}`,
        source: overtureReference(unit, release.releaseId, "/geometry"),
        variant: variant.variant,
        availability:
          variant.areaId === chosenAreaId
            ? ("embedded-runtime" as const)
            : ("reference-only" as const),
        ...(variant.bbox ? { bbox: variant.bbox } : {}),
        ...(variant.geometryType ? { geometryType: variant.geometryType } : {}),
        ...(variant.vertexCount === undefined ? {} : { vertexCount: variant.vertexCount }),
        ...(variant.sha256 ? { sha256: variant.sha256 } : {}),
      })),
      ...(legacy
        ? [
            {
              id: `natural-earth-adm1:${legacy.adm1Code}`,
              source: naturalEarthReference(legacy.adm1Code, "/geometry"),
              variant: "legacy" as const,
              availability: "reference-only" as const,
            },
          ]
        : []),
    ];
    if (!geometryReferences.some((reference) => reference.availability === "embedded-runtime")) {
      throw new Error(`${unitLabel(unit)}: the retained geometry is not one of the recorded Overture variants.`);
    }

    records.push({
      id: identity.projectId,
      status: "active",
      identifiers,
      ...(legacy?.properties.postal
        ? {
            codes: {
              postal: [
                {
                  value: legacy.properties.postal,
                  provenance: [naturalEarthReference(legacy.adm1Code, "/postal")],
                },
              ],
            },
          }
        : {}),
      names,
      administration: { countryCodes: [config.countryCode], level: 1 },
      relationships: {
        administrativeParents: unit.parentDivisionId
          ? [
              {
                targetId: `overture-gers:${unit.parentDivisionId}`,
                role: "default-parent",
                provenance: [overtureReference(unit, release.releaseId, "/parent_division_id")],
              },
            ]
          : [],
        sovereigns: [
          {
            targetId: `iso-3166-1-alpha-2:${config.countryCode}`,
            role: "sovereign",
            provenance: [projectReference("/relationships/sovereigns")],
          },
        ],
        geographicRegions: config.geographicRegions,
        quizCollections: config.quizCollections,
      },
      geometryReferences,
      politicalPerspectives: [
        {
          mode: "manual-review",
          entities: [],
          provenance: [projectReference("/politicalPerspectives")],
        },
      ],
      fieldProvenance: {
        "/identifiers": [
          overtureRef,
          ...(supplement && unit.supplement
            ? [wikidataReference(supplement, unit.supplement, "/identifiers/wikidata")]
            : []),
          ...(legacy ? [naturalEarthReference(legacy.adm1Code)] : []),
        ],
        "/names": [
          overtureReference(unit, release.releaseId, "/names"),
          ...(supplement && unit.supplement
            ? [wikidataReference(supplement, unit.supplement, "/labels/en")]
            : []),
        ],
        "/administration": [
          overtureReference(unit, release.releaseId, "/admin_level"),
          projectReference("/administration"),
        ],
        "/relationships/geographicRegions": [projectReference("/relationships/geographicRegions")],
        "/relationships/quizCollections": [projectReference("/relationships/quizCollections")],
        "/geometryReferences": [overtureReference(unit, release.releaseId, "/geometry")],
      },
      sourceSnapshots: [overtureRef, ...(legacy ? [naturalEarthReference(legacy.adm1Code)] : [])],
      review: {
        reason: config.reviewReason,
        reviewedAt: REVIEWED_AT,
        sourceUrl: "https://docs.overturemaps.org/schema/reference/divisions/division/",
        sourceLicense: "ODbL-1.0",
      },
    });
  }

  const unaccounted = legacySnapshot.features.filter(
    (feature) => !usedLegacy.has(feature.adm1Code) && !retired.has(feature.adm1Code),
  );
  if (unaccounted.length) {
    throw new Error(
      `${config.label} legacy rows neither matched nor retired: ${unaccounted
        .map((feature) => feature.displayName)
        .join(", ")}. Retire them explicitly in the identity registry.`,
    );
  }
  for (const adm1Code of retired.keys()) {
    if (!legacyByCode.has(adm1Code)) {
      throw new Error(`${config.label} retires unknown legacy row ${adm1Code}.`);
    }
  }

  const replaced = replaceCountryGeometries(topology, {
    legacyCountryCode: config.legacyCountryCode,
    source: geometrySnapshot,
    items,
  });
  replaced.topology.metadata = recordMigration(replaced.topology.metadata, {
    countryCode: config.legacyCountryCode,
    geometryPolicy: config.geometryPolicy,
    releaseId: release.releaseId,
  });

  // Decode only this country: converting the whole world once per country is what makes a
  // build with hundreds of replacements slow. Arcs are shared, so the view is cheap.
  const objectName = Object.keys(replaced.topology.objects)[0];
  const countryView = {
    ...replaced.topology,
    objects: {
      [objectName]: {
        ...replaced.topology.objects[objectName],
        geometries: (replaced.topology.objects[objectName].geometries || []).filter(
          (geometry) => geometry.properties?.adm0_a3 === config.legacyCountryCode,
        ),
      },
    },
  };
  const features = loadAdmin1Topology(countryView, countryRegions).filter(
    (feature) => feature.properties.countryCode === config.legacyCountryCode,
  );
  if (
    features.length !== config.expectedCount ||
    new Set(features.map((feature) => feature.properties.id)).size !== config.expectedCount
  ) {
    throw new Error(`${config.label} runtime has ${features.length} features after replacement.`);
  }

  const newKeys = new Set(buildNameIndex(features).keys());
  const legacyKeys = new Set(
    legacySnapshot.features
      .filter((feature) => !retired.has(feature.adm1Code))
      .flatMap((feature) =>
        feature.acceptedAnswers
          .filter((answer) => !isCountryNameAlias(
              answer,
              DISPLAY_NAME_OVERRIDES[feature.adm1Code] || feature.displayName,
              config,
            ))
          .map(normalizeGuess),
      ),
  );
  const acceptedAnswersRemoved = [...legacyKeys].filter((key) => !newKeys.has(key)).sort();
  if (acceptedAnswersRemoved.length) {
    throw new Error(
      `${config.label} replacement would stop accepting: ${acceptedAnswersRemoved.join(", ")}. Add them as reviewed aliases or retire the legacy row.`,
    );
  }
  const sourceTimestamps = units
    .map((unit) => unit.latestUpdateTime)
    .filter((value): value is string => Boolean(value))
    .sort();

  return {
    items,
    topology: replaced.topology,
    canonicalDocument: {
      schemaVersion: "1.0.0",
      databaseLicense: "ODbL-1.0",
      databaseLicenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
      records,
    },
    comparison: {
      countryCode: config.countryCode,
      countryLabel: config.label,
      unitLabel: config.unitLabel,
      releaseId: release.releaseId,
      legacyCount: legacySnapshot.features.length,
      canonicalCount: records.length,
      preservedRuntimeIds,
      newUnits,
      retiredLegacy: [...retired].map(([adm1Code, reason]) => ({
        adm1Code,
        displayName: legacyByCode.get(adm1Code)?.displayName || adm1Code,
        reason,
      })),
      displayNameChanges,
      acceptedAnswersRemoved,
      acceptedAnswersAdded: [...newKeys].filter((key) => !legacyKeys.has(key)).length,
      removedLegacyFeatures: replaced.stats.removedFeatures,
      addedArcs: replaced.stats.addedArcs,
      droppedRings: replaced.stats.droppedRings,
      placeholderFeatures: replaced.stats.placeholderFeatures,
      sourceTimestampRange: {
        earliest: sourceTimestamps[0] || null,
        latest: sourceTimestamps.at(-1) || null,
      },
    },
  };
}
