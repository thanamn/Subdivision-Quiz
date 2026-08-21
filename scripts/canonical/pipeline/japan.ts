import type { Feature, Geometry } from "geojson";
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
import type {
  SubdivisionFeature,
  SubdivisionProperties,
} from "../../../src/domain/types";
import { buildNameIndex } from "../../../src/geo/nameIndex";
import { normalizeGuess } from "../../../src/geo/normalization";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";
import { sha256 } from "./io";
import type {
  JapanComparison,
  JapanVerticalSlice,
  EditorialOverlayDocument,
  IdentityRegistry,
  OvertureBakeoff,
  OvertureDivision,
  ReleasePin,
  RuntimeTopology,
} from "./types";

const REVIEWED_AT = "2026-08-22";
const NATURAL_EARTH_RELEASE = "5.1.1";

function sourceReferenceKey(reference: SourceReference) {
  return [
    reference.sourceId,
    reference.release,
    reference.recordId,
    reference.propertyPath,
  ].join("|");
}

function mergeName(
  names: Map<string, TypedNameCandidate>,
  candidate: TypedNameCandidate,
) {
  const key = [
    normalizeGuess(candidate.value),
    candidate.language || "",
    candidate.kind,
  ].join("|");
  const existing = names.get(key);
  if (!existing) {
    names.set(key, candidate);
    return;
  }

  const provenance = new Map(
    [...existing.provenance, ...candidate.provenance].map((reference) => [
      sourceReferenceKey(reference),
      reference,
    ]),
  );
  names.set(key, {
    ...existing,
    acceptedAsAnswer:
      existing.acceptedAsAnswer || candidate.acceptedAsAnswer,
    displayEligible: existing.displayEligible || candidate.displayEligible,
    provenance: [...provenance.values()],
  });
}

function naturalEarthReference(
  feature: SubdivisionFeature,
  propertyPath?: string,
): SourceReference {
  return {
    sourceId: "natural-earth-admin1",
    release: NATURAL_EARTH_RELEASE,
    recordId: feature.properties.adm1Code,
    propertyPath,
    retrievedAt: REVIEWED_AT,
  };
}

function overtureReference(
  division: OvertureDivision,
  releaseId: string,
  propertyPath?: string,
): SourceReference {
  return {
    sourceId: "overture-divisions",
    release: releaseId,
    recordId: division.overtureId,
    propertyPath,
    ...(division.sourceSummary.latestUpdateTime
      ? { sourceTimestamp: division.sourceSummary.latestUpdateTime }
      : {}),
    retrievedAt: REVIEWED_AT,
  };
}

function projectReference(propertyPath?: string): SourceReference {
  return {
    sourceId: "project-editorial",
    propertyPath,
    retrievedAt: REVIEWED_AT,
  };
}

function scriptFor(value: string) {
  if (/\p{Script=Han}/u.test(value)) {
    return "Jpan";
  }
  if (/\p{Script=Latin}/u.test(value)) {
    return "Latn";
  }
  return undefined;
}

function overtureRuleKind(variant: string | null): NameKind {
  switch (variant) {
    case "official":
      return "official";
    case "common":
      return "common";
    case "historical":
      return "historical";
    case "short":
      return "abbreviation";
    default:
      return "alternate";
  }
}

function acceptedLegacyNameKeys(feature: SubdivisionFeature) {
  return new Set(buildNameIndex([feature]).keys());
}

function legacyNameKind(feature: SubdivisionFeature, value: string): NameKind {
  const normalized = normalizeGuess(value);
  if (normalized === normalizeGuess(feature.properties.name)) {
    return "canonical";
  }
  if (
    feature.properties.nativeNames.some(
      (name) => normalizeGuess(name.name) === normalized,
    )
  ) {
    return "official";
  }
  if (
    feature.properties.localNames.some((name) => normalizeGuess(name) === normalized)
  ) {
    return "romanization";
  }
  return "alternate";
}

function languageForLegacyName(feature: SubdivisionFeature, value: string) {
  const normalized = normalizeGuess(value);
  const nativeName = feature.properties.nativeNames.find(
    (name) => normalizeGuess(name.name) === normalized,
  );
  if (nativeName) {
    return nativeName.lang;
  }
  if (
    feature.properties.localNames.some((name) => normalizeGuess(name) === normalized)
  ) {
    return "ja-Latn";
  }
  return "en";
}

function buildNames(
  feature: SubdivisionFeature,
  division: OvertureDivision,
  releaseId: string,
) {
  const names = new Map<string, TypedNameCandidate>();
  const acceptedKeys = acceptedLegacyNameKeys(feature);
  const identifiers: ExternalIdentifier[] = feature.properties.code
    ? [{ system: "iso-3166-2", value: feature.properties.code }]
    : [];
  const context = {
    identifiers,
    postalCodes: feature.properties.postal
      ? [feature.properties.postal]
      : [],
  };

  for (const value of feature.properties.aliases) {
    const suggestedKind = legacyNameKind(feature, value);
    const kind = classifyNameCandidateKind(value, suggestedKind, context);
    mergeName(names, {
      value,
      language: languageForLegacyName(feature, value),
      script: scriptFor(value),
      kind,
      acceptedAsAnswer: acceptedKeys.has(normalizeGuess(value)),
      displayEligible:
        normalizeGuess(value) === normalizeGuess(feature.properties.name),
      provenance: [naturalEarthReference(feature, "/names")],
    });
  }

  if (division.names.primary) {
    mergeName(names, {
      value: division.names.primary,
      language: "ja",
      script: scriptFor(division.names.primary),
      kind: "official",
      acceptedAsAnswer: acceptedKeys.has(normalizeGuess(division.names.primary)),
      displayEligible: true,
      provenance: [overtureReference(division, releaseId, "/names/primary")],
    });
  }

  for (const [language, value] of Object.entries(division.names.common)) {
    if (language !== "en" && language !== "ja") {
      continue;
    }
    mergeName(names, {
      value,
      language,
      script: scriptFor(value),
      kind: "common",
      acceptedAsAnswer: acceptedKeys.has(normalizeGuess(value)),
      displayEligible: language === "en" || language === "ja",
      provenance: [
        overtureReference(division, releaseId, `/names/common/${language}`),
      ],
    });
  }

  for (const rule of division.names.rules) {
    if (!rule.value) {
      continue;
    }
    mergeName(names, {
      value: rule.value,
      ...(rule.language ? { language: rule.language } : {}),
      script: scriptFor(rule.value),
      kind: overtureRuleKind(rule.variant),
      acceptedAsAnswer: acceptedKeys.has(normalizeGuess(rule.value)),
      displayEligible: false,
      ...(Array.isArray(rule.perspectives) &&
      rule.perspectives.every((item) => typeof item === "string")
        ? { perspectives: rule.perspectives as string[] }
        : {}),
      provenance: [overtureReference(division, releaseId, "/names/rules")],
    });
  }

  const result = [...names.values()];
  const issues = validateTypedNames(result);
  if (issues.length) {
    throw new Error(
      `${feature.properties.code}: invalid canonical names: ${issues.join("; ")}`,
    );
  }
  return result;
}

function runtimeNames(
  feature: SubdivisionFeature,
  names: TypedNameCandidate[],
): RuntimeNameCandidate[] {
  const acceptedKeys = acceptedLegacyNameKeys(feature);
  return feature.properties.aliases.map((value) => {
    const normalized = normalizeGuess(value);
    const canonical = names.find(
      (candidate) => normalizeGuess(candidate.value) === normalized,
    );
    return {
      value,
      ...(canonical?.language ? { language: canonical.language } : {}),
      ...(canonical?.script ? { script: canonical.script } : {}),
      kind: canonical?.kind || legacyNameKind(feature, value),
      acceptedAsAnswer: acceptedKeys.has(normalized),
      displayEligible:
        normalized === normalizeGuess(feature.properties.name),
    };
  });
}

function localTypeNames(division: OvertureDivision, releaseId: string) {
  if (!division.localType || typeof division.localType !== "object") {
    return [];
  }

  return Object.entries(division.localType as Record<string, unknown>)
    .filter((entry): entry is [string, string] => typeof entry[1] === "string")
    .map(([language, value]): TypedNameCandidate => ({
      value,
      language,
      script: scriptFor(value),
      kind: "official",
      acceptedAsAnswer: false,
      displayEligible: true,
      provenance: [
        overtureReference(division, releaseId, `/local_type/${language}`),
      ],
    }));
}

function uniqueIdentifiers(identifiers: ExternalIdentifier[]) {
  return [
    ...new Map(
      identifiers.map((identifier) => [
        `${identifier.system}|${identifier.value}`,
        identifier,
      ]),
    ).values(),
  ];
}

function buildRecord(
  feature: SubdivisionFeature,
  division: OvertureDivision,
  releaseId: string,
  projectId: string,
  wikidataDecision?: {
    id: string;
    value: string;
    rejectedSourceValue?: string;
  },
): { record: CanonicalRecord; runtimeNames: RuntimeNameCandidate[] } {
  const isoCode = feature.properties.code;
  if (!isoCode || division.region !== isoCode) {
    throw new Error(
      `Japan crosswalk mismatch: ${feature.properties.name} / ${division.region}`,
    );
  }
  const legacyWikidataId = feature.properties.wikidataId;
  const upstreamWikidataId = division.wikidata;
  if (legacyWikidataId && upstreamWikidataId && legacyWikidataId !== upstreamWikidataId) {
    if (
      !wikidataDecision ||
      wikidataDecision.value !== upstreamWikidataId ||
      (wikidataDecision.rejectedSourceValue &&
        wikidataDecision.rejectedSourceValue !== legacyWikidataId)
    ) {
      throw new Error(
        `${isoCode}: unresolved Wikidata conflict ${legacyWikidataId} / ${upstreamWikidataId}`,
      );
    }
  }
  const canonicalWikidataId =
    wikidataDecision?.value || upstreamWikidataId || legacyWikidataId;

  const names = buildNames(feature, division, releaseId);
  const overtureRef = overtureReference(division, releaseId);
  const naturalRef = naturalEarthReference(feature);
  const identifiers = uniqueIdentifiers([
    { system: "overture-gers", value: division.overtureId },
    { system: "iso-3166-2", value: isoCode },
    ...(canonicalWikidataId
      ? [
          {
            system: "wikidata" as const,
            value: canonicalWikidataId,
          },
        ]
      : []),
    ...division.sourceSummary.osmRelationIds.map((value) => ({
      system: "osm-relation" as const,
      value,
    })),
    {
      system: "natural-earth-adm1",
      value: feature.properties.adm1Code,
    },
  ]);
  const geometryReferences: CanonicalRecord["geometryReferences"] = [
    {
      id: `natural-earth-adm1:${feature.properties.adm1Code}`,
      source: naturalEarthReference(feature, "/geometry"),
      variant: "legacy",
      availability: "embedded-runtime",
    },
    ...division.geometryVariants.map((geometry) => ({
      id: `overture-division-area:${geometry.areaId}`,
      source: overtureReference(division, releaseId, "/geometry"),
      variant: geometry.variant,
      availability: "reference-only" as const,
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
      ...(geometry.vertexCount === null
        ? {}
        : { vertexCount: geometry.vertexCount }),
      sha256: geometry.geometrySha256,
    })),
  ];

  const record: CanonicalRecord = {
    id: projectId,
    status: "active",
    identifiers,
    ...(feature.properties.postal
      ? {
          codes: {
            postal: [
              {
                value: feature.properties.postal,
                provenance: [naturalEarthReference(feature, "/postal")],
              },
            ],
          },
        }
      : {}),
    names,
    administration: {
      countryCodes: ["JP"],
      level: 1,
      localType: localTypeNames(division, releaseId),
    },
    relationships: {
      administrativeParents: division.parentDivisionId
        ? [
            {
              targetId: `overture-gers:${division.parentDivisionId}`,
              role: "default-parent",
              provenance: [
                overtureReference(division, releaseId, "/parent_division_id"),
              ],
            },
          ]
        : [],
      sovereigns: [
        {
          targetId: "iso-3166-1-alpha-2:JP",
          role: "sovereign",
          provenance: [projectReference("/relationships/sovereigns")],
        },
      ],
      geographicRegions: ["geo-east-asia"],
      quizCollections: ["quiz-japan-prefectures"],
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
      "/identifiers": [overtureRef, naturalRef],
      "/names": [
        overtureReference(division, releaseId, "/names"),
        naturalEarthReference(feature, "/names"),
      ],
      "/administration": [
        overtureReference(division, releaseId, "/admin_level"),
        projectReference("/administration"),
      ],
      "/relationships/geographicRegions": [
        projectReference("/relationships/geographicRegions"),
      ],
      "/relationships/quizCollections": [
        projectReference("/relationships/quizCollections"),
      ],
      "/geometryReferences": [
        overtureReference(division, releaseId, "/geometry"),
        naturalEarthReference(feature, "/geometry"),
      ],
      ...(wikidataDecision
        ? {
            "/identifiers/wikidata": [
              overtureReference(division, releaseId, "/wikidata"),
              projectReference(
                `/editorial/${wikidataDecision.id}/identifiers/wikidata`,
              ),
            ],
          }
        : {}),
    },
    sourceSnapshots: [overtureRef, naturalRef],
    review: {
      reason:
        "Japan vertical slice: Overture identity and names reviewed against the legacy runtime; Natural Earth geometry remains the runtime fallback pending geometry-variant review.",
      reviewedAt: REVIEWED_AT,
      sourceUrl:
        "https://docs.overturemaps.org/schema/reference/divisions/division/",
      sourceLicense: "ODbL-1.0",
    },
  };

  return { record, runtimeNames: runtimeNames(feature, names) };
}

export function stripCanonicalRuntimeMetadata(topology: RuntimeTopology) {
  const clean = structuredClone(topology);
  delete clean.metadata;
  for (const object of Object.values(clean.objects)) {
    for (const geometry of object.geometries || []) {
      if (!geometry.properties) {
        continue;
      }
      delete geometry.properties.canonical_id;
      delete geometry.properties.overture_id;
      delete geometry.properties.canonical_source_release;
      delete geometry.properties.canonical_wikidata_id;
      delete geometry.properties.canonical_names;
    }
  }
  return clean;
}

function countryFeatures(
  topology: RuntimeTopology,
  countryRegions: CountryRegionLookup,
) {
  return loadAdmin1Topology(topology, countryRegions)
    .filter((feature) => feature.properties.countryCode === "JPN")
    .sort((left, right) =>
      (left.properties.code || "").localeCompare(right.properties.code || ""),
    );
}

function keysForFeatures(features: SubdivisionFeature[]) {
  return new Set(buildNameIndex(features).keys());
}

function setDifference(left: Set<string>, right: Set<string>) {
  return [...left].filter((value) => !right.has(value)).sort();
}

function featureByCode(
  features: Array<Feature<Geometry, SubdivisionProperties>>,
) {
  return new Map(features.map((feature) => [feature.properties.code || "", feature]));
}

export function buildJapanVerticalSlice({
  topology,
  countryRegions,
  bakeoff,
  release,
  overlays,
  identityRegistry,
}: {
  topology: RuntimeTopology;
  countryRegions: CountryRegionLookup;
  bakeoff: OvertureBakeoff;
  release: ReleasePin;
  overlays: EditorialOverlayDocument;
  identityRegistry: IdentityRegistry;
}): JapanVerticalSlice {
  if (bakeoff.source.releaseId !== release.releaseId) {
    throw new Error(
      `Bake-off release ${bakeoff.source.releaseId} does not match pin ${release.releaseId}`,
    );
  }

  const baselineTopology = stripCanonicalRuntimeMetadata(topology);
  const legacy = countryFeatures(baselineTopology, countryRegions);
  const jurisdiction = bakeoff.jurisdictions.find((item) => item.id === "japan");
  if (!jurisdiction) {
    throw new Error("Pinned bake-off does not contain the Japan jurisdiction.");
  }

  const playableSubtypes = new Set(jurisdiction.selection.playableSubtypes);
  const playableLevels = new Set(jurisdiction.selection.adminLevels);
  const candidates = jurisdiction.divisions.filter(
    (division) =>
      division.country === "JP" &&
      playableSubtypes.has(division.subtype) &&
      division.adminLevel !== null &&
      playableLevels.has(division.adminLevel),
  );
  const candidatesByIso = new Map(
    candidates.map((division) => [division.region || "", division]),
  );

  if (legacy.length !== 47 || candidates.length !== 47) {
    throw new Error(
      `Japan policy requires 47 records; legacy=${legacy.length}, Overture=${candidates.length}`,
    );
  }
  if (candidatesByIso.size !== candidates.length) {
    throw new Error("Japan Overture candidates contain duplicate ISO region codes.");
  }
  if (
    identityRegistry.countryCode !== "JP" ||
    identityRegistry.identities.length !== 47
  ) {
    throw new Error(
      `Japan identity registry must contain 47 project-owned IDs; found ${identityRegistry.identities.length}`,
    );
  }
  const identityByIso = new Map<string, string>();
  for (const identity of identityRegistry.identities) {
    const isoIdentifiers = identity.matchIdentifiers.filter(
      (identifier) => identifier.system === "iso-3166-2",
    );
    for (const identifier of isoIdentifiers) {
      if (identityByIso.has(identifier.value)) {
        throw new Error(`Duplicate Japan identity registry match ${identifier.value}.`);
      }
      identityByIso.set(identifier.value, identity.projectId);
    }
  }
  if (identityByIso.size !== 47) {
    throw new Error(
      `Japan identity registry requires 47 unique ISO crosswalks; found ${identityByIso.size}`,
    );
  }

  const records: CanonicalRecord[] = [];
  const runtimeNamesByIsoCode = new Map<string, RuntimeNameCandidate[]>();
  let wikidataAgreementCount = 0;
  const wikidataCorrections: JapanComparison["wikidataCorrections"] = [];
  for (const feature of legacy) {
    const isoCode = feature.properties.code || "";
    const division = candidatesByIso.get(isoCode);
    if (!division) {
      throw new Error(`Japan Overture crosswalk missing ${isoCode}.`);
    }
    const projectId = identityByIso.get(isoCode);
    if (!projectId) {
      throw new Error(`Japan identity registry cannot resolve ${isoCode}.`);
    }
    const decision = overlays.decisions.find(
      (item) =>
        item.action === "override" &&
        item.target.projectId === projectId &&
        item.fieldOverrides?.["/identifiers/wikidata"],
    );
    const fieldOverride = decision?.fieldOverrides?.["/identifiers/wikidata"];
    const wikidataDecision =
      decision && typeof fieldOverride?.value === "string"
        ? {
            id: decision.id,
            value: fieldOverride.value,
            ...(typeof fieldOverride.rejectedSourceValue === "string"
              ? { rejectedSourceValue: fieldOverride.rejectedSourceValue }
              : {}),
          }
        : undefined;
    const built = buildRecord(
      feature,
      division,
      release.releaseId,
      projectId,
      wikidataDecision,
    );
    records.push(built.record);
    runtimeNamesByIsoCode.set(isoCode, built.runtimeNames);
    if (
      feature.properties.wikidataId &&
      feature.properties.wikidataId === division.wikidata
    ) {
      wikidataAgreementCount += 1;
    } else if (
      feature.properties.wikidataId &&
      division.wikidata &&
      wikidataDecision
    ) {
      wikidataCorrections.push({
        code: isoCode,
        legacy: feature.properties.wikidataId,
        canonical: wikidataDecision.value,
        decisionId: wikidataDecision.id,
      });
    }
  }

  const migratedTopology = structuredClone(baselineTopology);
  for (const object of Object.values(migratedTopology.objects)) {
    for (const geometry of object.geometries || []) {
      const properties = geometry.properties;
      if (properties?.adm0_a3 !== "JPN") {
        continue;
      }
      const isoCode = properties.iso_3166_2 || "";
      const division = candidatesByIso.get(isoCode);
      const runtimeNameCandidates = runtimeNamesByIsoCode.get(isoCode);
      if (!division || !runtimeNameCandidates) {
        throw new Error(`Cannot emit Japan runtime metadata for ${isoCode}.`);
      }
      const projectId = identityByIso.get(isoCode);
      if (!projectId) {
        throw new Error(`Cannot emit a project ID for ${isoCode}.`);
      }
      properties.canonical_id = projectId;
      properties.overture_id = division.overtureId;
      properties.canonical_source_release = release.releaseId;
      properties.canonical_wikidata_id =
        division.wikidata || properties.wikidataid;
      properties.canonical_names = runtimeNameCandidates;
    }
  }
  migratedTopology.metadata = {
    schemaVersion: "1.0.0",
    databaseLicense: "ODbL-1.0",
    licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
    attribution:
      "Overture Maps Foundation and contributors; Natural Earth; Wikidata; mledoze/countries; Subdivision Quiz editorial data",
    overtureRelease: release.releaseId,
    canonicalMigrations: ["JPN"],
    geometryPolicy: {
      JPN: "Natural Earth legacy geometry retained pending Overture land/territorial review",
    },
  };

  const migrated = countryFeatures(migratedTopology, countryRegions);
  const legacyByCode = featureByCode(legacy);
  const migratedByCode = featureByCode(migrated);
  const runtimeIdChanges: JapanComparison["runtimeIdChanges"] = [];
  const displayNameChanges: JapanComparison["displayNameChanges"] = [];
  for (const [code, before] of legacyByCode) {
    const after = migratedByCode.get(code);
    if (!after) {
      throw new Error(`Migrated Japan runtime is missing ${code}.`);
    }
    if (before.properties.id !== after.properties.id) {
      runtimeIdChanges.push({
        code,
        before: before.properties.id,
        after: after.properties.id,
      });
    }
    if (before.properties.name !== after.properties.name) {
      displayNameChanges.push({
        code,
        before: before.properties.name,
        after: after.properties.name,
      });
    }
  }

  const beforeKeys = keysForFeatures(legacy);
  const afterKeys = keysForFeatures(migrated);
  const acceptedNameKeysAdded = setDifference(afterKeys, beforeKeys);
  const acceptedNameKeysRemoved = setDifference(beforeKeys, afterKeys);
  const overtureEnglishNameDifferences = legacy.flatMap((feature) => {
    const code = feature.properties.code || "";
    const overture = candidatesByIso.get(code)?.names.common.en;
    return overture && normalizeGuess(overture) !== normalizeGuess(feature.properties.name)
      ? [{ code, legacy: feature.properties.name, overture }]
      : [];
  });
  const sourceTimestamps = candidates
    .map((candidate) => candidate.sourceSummary.latestUpdateTime)
    .filter((value): value is string => Boolean(value))
    .sort();
  const pendingOvertureNameCount = records.reduce(
    (count, record) =>
      count +
      record.names.filter(
        (name) =>
          !name.acceptedAsAnswer &&
          name.provenance.some(
            (reference) => reference.sourceId === "overture-divisions",
          ),
      ).length,
    0,
  );

  const comparison: JapanComparison = {
    releaseId: release.releaseId,
    legacyCount: legacy.length,
    canonicalCount: records.length,
    isoCrosswalkCount: candidatesByIso.size,
    wikidataAgreementCount,
    wikidataCorrections,
    overtureGeometryReferenceCount: candidates.reduce(
      (count, candidate) => count + candidate.geometryVariants.length,
      0,
    ),
    canonicalIdsAttached: migrated.filter(
      (feature) => feature.properties.canonicalId,
    ).length,
    runtimeIdChanges,
    displayNameChanges,
    acceptedNameKeysAdded,
    acceptedNameKeysRemoved,
    overtureEnglishNameDifferences,
    pendingOvertureNameCount,
    arcsSha256Before: sha256(baselineTopology.arcs),
    arcsSha256After: sha256(migratedTopology.arcs),
    sourceTimestampRange: {
      earliest: sourceTimestamps[0] || null,
      latest: sourceTimestamps.at(-1) || null,
    },
    geometryDecision: "legacy-natural-earth-runtime",
  };

  if (
    comparison.runtimeIdChanges.length ||
    comparison.displayNameChanges.length ||
    comparison.acceptedNameKeysAdded.length ||
    comparison.acceptedNameKeysRemoved.length ||
    comparison.arcsSha256Before !== comparison.arcsSha256After
  ) {
    throw new Error(
      "Japan migration changed legacy IDs, display names, accepted answers, or geometry arcs.",
    );
  }

  const canonicalDocument: CanonicalRecordDocument = {
    schemaVersion: "1.0.0",
    databaseLicense: "ODbL-1.0",
    databaseLicenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
    records,
  };

  return {
    canonicalDocument,
    comparison,
    topology: migratedTopology,
    runtimeNamesByIsoCode,
  };
}
