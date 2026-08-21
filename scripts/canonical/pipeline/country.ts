import type { Feature, Geometry } from "geojson";
import {
  applyNameOverlay,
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
  CountryComparison,
  CountryMigrationConfig,
  CountryVerticalSlice,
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

function legacyNameKind(
  feature: SubdivisionFeature,
  value: string,
  config?: CountryMigrationConfig,
): NameKind {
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
    return config?.legacyLocalNameKind || "alternate";
  }
  return "alternate";
}

function languageForLegacyName(
  feature: SubdivisionFeature,
  value: string,
  config: CountryMigrationConfig,
) {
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
    return config.romanizationLanguage || config.localLanguages[0] || "en";
  }
  return "en";
}

function buildNames(
  feature: SubdivisionFeature,
  division: OvertureDivision,
  releaseId: string,
  config: CountryMigrationConfig,
) {
  const names = new Map<string, TypedNameCandidate>();
  const acceptedKeys = acceptedLegacyNameKeys(feature);
  const identifiers: ExternalIdentifier[] = uniqueIdentifiers([
    ...(division.region
      ? [{ system: "iso-3166-2" as const, value: division.region }]
      : []),
    ...(feature.properties.code
      ? [
          {
            system: "iso-3166-2" as const,
            value: feature.properties.code,
          },
        ]
      : []),
  ]);
  const context = {
    identifiers,
    postalCodes: feature.properties.postal
      ? [feature.properties.postal]
      : [],
  };

  for (const value of feature.properties.aliases) {
    const suggestedKind = legacyNameKind(feature, value, config);
    const kind = classifyNameCandidateKind(value, suggestedKind, context);
    mergeName(names, {
      value,
      language: languageForLegacyName(feature, value, config),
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
      language: config.localLanguages[0],
      script: scriptFor(division.names.primary),
      kind: "official",
      acceptedAsAnswer: acceptedKeys.has(normalizeGuess(division.names.primary)),
      displayEligible: true,
      provenance: [overtureReference(division, releaseId, "/names/primary")],
    });
  }

  for (const [language, value] of Object.entries(division.names.common)) {
    if (language !== "en" && !config.localLanguages.includes(language)) {
      continue;
    }
    mergeName(names, {
      value,
      language,
      script: scriptFor(value),
      kind: "common",
      acceptedAsAnswer: acceptedKeys.has(normalizeGuess(value)),
      displayEligible:
        language === "en" || config.localLanguages.includes(language),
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
    const matchingNames = names.filter(
      (candidate) => normalizeGuess(candidate.value) === normalized,
    );
    const canonical =
      matchingNames.find((candidate) => candidate.editorialDecision) ||
      matchingNames[0];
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

function compactCode(value: string) {
  return normalizeGuess(value).replace(/\s+/g, "");
}

function storedCodeKeys(
  identifiers: ExternalIdentifier[],
  postalCode?: string,
) {
  const values = new Set<string>();
  for (const identifier of identifiers) {
    if (
      identifier.system !== "iso-3166-2" &&
      identifier.system !== "iso-3166-1-alpha-2" &&
      identifier.system !== "official"
    ) {
      continue;
    }
    values.add(compactCode(identifier.value));
    const separator = identifier.value.lastIndexOf("-");
    if (separator >= 0 && separator < identifier.value.length - 1) {
      values.add(compactCode(identifier.value.slice(separator + 1)));
    }
  }
  if (postalCode) {
    values.add(compactCode(postalCode));
  }
  return values;
}

function buildRecord(
  feature: SubdivisionFeature,
  division: OvertureDivision,
  releaseId: string,
  projectId: string,
  config: CountryMigrationConfig,
  wikidataDecision?: {
    id: string;
    value: string;
    rejectedSourceValue?: string;
  },
  nameDecisions: Array<{
    id: string;
    reviewedAt: string;
    names: NonNullable<EditorialOverlayDocument["decisions"][number]["names"]>;
  }> = [],
): { record: CanonicalRecord; runtimeNames: RuntimeNameCandidate[] } {
  const legacyIsoCode = feature.properties.code;
  const currentIsoCode = division.region;
  if (!legacyIsoCode || !currentIsoCode) {
    throw new Error(
      `${config.label} crosswalk lacks an ISO code: ${feature.properties.name} / ${division.region}`,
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
        `${currentIsoCode}: unresolved Wikidata conflict ${legacyWikidataId} / ${upstreamWikidataId}`,
      );
    }
  }
  const canonicalWikidataId =
    wikidataDecision?.value || upstreamWikidataId || legacyWikidataId;

  const overtureRef = overtureReference(division, releaseId);
  const naturalRef = naturalEarthReference(feature);
  const identifiers = uniqueIdentifiers([
    { system: "overture-gers", value: division.overtureId },
    { system: "iso-3166-2", value: currentIsoCode },
    ...(legacyIsoCode !== currentIsoCode
      ? [{ system: "iso-3166-2" as const, value: legacyIsoCode }]
      : []),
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
  const importedNames = buildNames(feature, division, releaseId, config);
  const appliedNames = nameDecisions.reduce(
    (current, nameDecision) => {
      const applied = applyNameOverlay(current.names, nameDecision.names, {
        id: nameDecision.id,
        reviewedAt: nameDecision.reviewedAt,
      });
      return {
        names: applied.names,
        unmatchedRejections: [
          ...current.unmatchedRejections,
          ...applied.unmatchedRejections,
        ],
      };
    },
    {
      names: importedNames,
      unmatchedRejections: [] as Array<{
        value: string;
        language?: string;
        kind?: NameKind;
        reason: string;
      }>,
    },
  );
  const codeKeys = storedCodeKeys(identifiers, feature.properties.postal);
  const unresolvedRejections = appliedNames.unmatchedRejections.filter(
    (rejection) => !codeKeys.has(compactCode(rejection.value)),
  );
  if (unresolvedRejections.length) {
    throw new Error(
      `${currentIsoCode}: editorial name rejections did not match an imported name or stored code: ${unresolvedRejections
        .map((rejection) => rejection.value)
        .join(", ")}`,
    );
  }
  const names = appliedNames.names;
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
      countryCodes: [config.countryCode],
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
      ...(nameDecisions.length
        ? {
            "/names/editorial": nameDecisions.map((nameDecision) =>
              projectReference(`/editorial/${nameDecision.id}/names`),
            ),
          }
        : {}),
    },
    sourceSnapshots: [overtureRef, naturalRef],
    review: {
      reason: config.reviewReason,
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
  config: CountryMigrationConfig,
) {
  return loadAdmin1Topology(topology, countryRegions)
    .filter(
      (feature) =>
        feature.properties.countryCode === config.legacyCountryCode,
    )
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

function identifierMatchesFeature(
  identifier: IdentityRegistry["identities"][number]["matchIdentifiers"][number],
  feature: SubdivisionFeature,
) {
  switch (identifier.system) {
    case "iso-3166-2":
      return feature.properties.code === identifier.value;
    case "natural-earth-adm1":
      return feature.properties.adm1Code === identifier.value;
    case "wikidata":
      return feature.properties.wikidataId === identifier.value;
    default:
      return false;
  }
}

function identifierMatchesDivision(
  identifier: IdentityRegistry["identities"][number]["matchIdentifiers"][number],
  division: OvertureDivision,
) {
  switch (identifier.system) {
    case "iso-3166-2":
      return division.region === identifier.value;
    case "overture-gers":
      return division.overtureId === identifier.value;
    case "wikidata":
      return division.wikidata === identifier.value;
    case "osm-relation":
      return division.sourceSummary.osmRelationIds.includes(identifier.value);
    default:
      return false;
  }
}

function crosswalkMethod(
  identity: IdentityRegistry["identities"][number],
  feature: SubdivisionFeature,
  division: OvertureDivision,
) {
  const legacyMatches = identity.matchIdentifiers
    .filter((identifier) => identifierMatchesFeature(identifier, feature))
    .map((identifier) => identifier.system);
  const overtureMatches = identity.matchIdentifiers
    .filter((identifier) => identifierMatchesDivision(identifier, division))
    .map((identifier) => identifier.system);
  const shared = legacyMatches.find((system) => overtureMatches.includes(system));
  return shared || `${legacyMatches.join("+")} -> ${overtureMatches.join("+")}`;
}

function stripCountryRuntimeMetadata(
  topology: RuntimeTopology,
  legacyCountryCode: string,
) {
  const clean = structuredClone(topology);
  for (const object of Object.values(clean.objects)) {
    for (const geometry of object.geometries || []) {
      if (geometry.properties?.adm0_a3 !== legacyCountryCode) {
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

export function buildCountryVerticalSlice({
  config,
  topology,
  countryRegions,
  bakeoff,
  release,
  overlays,
  identityRegistry,
}: {
  config: CountryMigrationConfig;
  topology: RuntimeTopology;
  countryRegions: CountryRegionLookup;
  bakeoff: OvertureBakeoff;
  release: ReleasePin;
  overlays: EditorialOverlayDocument;
  identityRegistry: IdentityRegistry;
}): CountryVerticalSlice {
  if (bakeoff.source.releaseId !== release.releaseId) {
    throw new Error(
      `Bake-off release ${bakeoff.source.releaseId} does not match pin ${release.releaseId}`,
    );
  }
  for (const decisionId of config.requiredEditorialDecisionIds || []) {
    if (!overlays.decisions.some((decision) => decision.id === decisionId)) {
      throw new Error(
        `${config.label} migration requires editorial decision ${decisionId}.`,
      );
    }
  }

  const baselineTopology = stripCountryRuntimeMetadata(
    topology,
    config.legacyCountryCode,
  );
  const legacy = countryFeatures(baselineTopology, countryRegions, config);
  const jurisdiction = bakeoff.jurisdictions.find(
    (item) => item.id === config.id,
  );
  if (!jurisdiction) {
    throw new Error(
      `Pinned bake-off does not contain the ${config.label} jurisdiction.`,
    );
  }

  const playableSubtypes = new Set(jurisdiction.selection.playableSubtypes);
  const playableLevels = new Set(jurisdiction.selection.adminLevels);
  const candidates = jurisdiction.divisions.filter(
    (division) =>
      division.country === config.countryCode &&
      playableSubtypes.has(division.subtype) &&
      division.adminLevel !== null &&
      playableLevels.has(division.adminLevel),
  );
  if (
    legacy.length !== config.expectedCount ||
    candidates.length !== config.expectedCount
  ) {
    throw new Error(
      `${config.label} policy requires ${config.expectedCount} records; legacy=${legacy.length}, Overture=${candidates.length}`,
    );
  }
  if (
    identityRegistry.countryCode !== config.countryCode ||
    identityRegistry.identities.length !== config.expectedCount
  ) {
    throw new Error(
      `${config.label} identity registry must contain ${config.expectedCount} project-owned IDs; found ${identityRegistry.identities.length}`,
    );
  }

  const resolved = identityRegistry.identities.map((identity) => {
    const matchedLegacy = legacy.filter((feature) =>
      identity.matchIdentifiers.some((identifier) =>
        identifierMatchesFeature(identifier, feature),
      ),
    );
    const matchedCandidates = candidates.filter((division) =>
      identity.matchIdentifiers.some((identifier) =>
        identifierMatchesDivision(identifier, division),
      ),
    );
    if (matchedLegacy.length !== 1 || matchedCandidates.length !== 1) {
      throw new Error(
        `${config.label} identity ${identity.projectId} resolved to ${matchedLegacy.length} legacy and ${matchedCandidates.length} Overture records.`,
      );
    }
    return {
      identity,
      feature: matchedLegacy[0],
      division: matchedCandidates[0],
      matchedBy: crosswalkMethod(
        identity,
        matchedLegacy[0],
        matchedCandidates[0],
      ),
    };
  });
  if (
    new Set(resolved.map((item) => item.feature.properties.adm1Code)).size !==
      resolved.length ||
    new Set(resolved.map((item) => item.division.overtureId)).size !==
      resolved.length
  ) {
    throw new Error(`${config.label} identity registry contains overlapping matches.`);
  }

  const records: CanonicalRecord[] = [];
  const runtimeNamesByAdm1Code = new Map<string, RuntimeNameCandidate[]>();
  const resolvedByAdm1Code = new Map(
    resolved.map((item) => [item.feature.properties.adm1Code, item]),
  );
  let wikidataAgreementCount = 0;
  let editorialNameDecisionCount = 0;
  const wikidataCorrections: CountryComparison["wikidataCorrections"] = [];
  for (const { identity, feature, division } of resolved) {
    const legacyCode = feature.properties.code || "";
    const currentCode = division.region || legacyCode;
    const projectId = identity.projectId;
    const decisions = overlays.decisions.filter(
      (item) =>
        item.action === "override" &&
        item.target.projectId === projectId,
    );
    const wikidataOverlayDecision = decisions.find(
      (item) => item.fieldOverrides?.["/identifiers/wikidata"],
    );
    const fieldOverride =
      wikidataOverlayDecision?.fieldOverrides?.["/identifiers/wikidata"];
    const wikidataDecision =
      wikidataOverlayDecision && typeof fieldOverride?.value === "string"
        ? {
            id: wikidataOverlayDecision.id,
            value: fieldOverride.value,
            ...(typeof fieldOverride.rejectedSourceValue === "string"
              ? { rejectedSourceValue: fieldOverride.rejectedSourceValue }
              : {}),
          }
        : undefined;
    const nameDecisions = decisions.flatMap((decision) =>
      decision.names
        ? [
            {
              id: decision.id,
              reviewedAt: decision.review.reviewedAt,
              names: decision.names,
            },
          ]
        : [],
    );
    const built = buildRecord(
      feature,
      division,
      release.releaseId,
      projectId,
      config,
      wikidataDecision,
      nameDecisions,
    );
    records.push(built.record);
    runtimeNamesByAdm1Code.set(feature.properties.adm1Code, built.runtimeNames);
    editorialNameDecisionCount +=
      nameDecisions.reduce(
        (count, decision) =>
          count +
          (decision.names.add?.length || 0) +
          (decision.names.reject?.length || 0),
        0,
      );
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
        code: currentCode,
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
      if (properties?.adm0_a3 !== config.legacyCountryCode) {
        continue;
      }
      const adm1Code = properties.adm1_code || "";
      const match = resolvedByAdm1Code.get(adm1Code);
      const runtimeNameCandidates = runtimeNamesByAdm1Code.get(adm1Code);
      // Natural Earth can retain non-playable placeholder geometries (Mexico
      // currently has MEX+99?). They remain legacy source material and must
      // not be silently promoted into canonical quiz records.
      if (!match) {
        continue;
      }
      if (!runtimeNameCandidates) {
        throw new Error(
          `Cannot emit ${config.label} runtime metadata for ${adm1Code}.`,
        );
      }
      properties.canonical_id = match.identity.projectId;
      properties.overture_id = match.division.overtureId;
      properties.canonical_source_release = release.releaseId;
      properties.canonical_wikidata_id =
        records
          .find((record) => record.id === match.identity.projectId)
          ?.identifiers.find((identifier) => identifier.system === "wikidata")
          ?.value || properties.wikidataid;
      properties.canonical_names = runtimeNameCandidates;
    }
  }
  const existingMetadata = migratedTopology.metadata || {};
  const existingMigrations = Array.isArray(existingMetadata.canonicalMigrations)
    ? existingMetadata.canonicalMigrations.filter(
        (value): value is string => typeof value === "string",
      )
    : [];
  const existingGeometryPolicy =
    existingMetadata.geometryPolicy &&
    typeof existingMetadata.geometryPolicy === "object"
      ? (existingMetadata.geometryPolicy as Record<string, string>)
      : {};
  migratedTopology.metadata = {
    schemaVersion: "1.0.0",
    databaseLicense: "ODbL-1.0",
    licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
    attribution:
      "Overture Maps Foundation and contributors; Natural Earth; Wikidata; mledoze/countries; Subdivision Quiz editorial data",
    overtureRelease: release.releaseId,
    canonicalMigrations: [
      ...new Set([...existingMigrations, config.legacyCountryCode]),
    ].sort(),
    geometryPolicy: {
      ...existingGeometryPolicy,
      [config.legacyCountryCode]: config.geometryPolicy,
    },
  };

  const migrated = countryFeatures(migratedTopology, countryRegions, config);
  const legacyByCode = featureByCode(legacy);
  const migratedByCode = featureByCode(migrated);
  const runtimeIdChanges: CountryComparison["runtimeIdChanges"] = [];
  const displayNameChanges: CountryComparison["displayNameChanges"] = [];
  for (const [code, before] of legacyByCode) {
    const after = migratedByCode.get(code);
    if (!after) {
      throw new Error(`Migrated ${config.label} runtime is missing ${code}.`);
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
    const match = resolvedByAdm1Code.get(feature.properties.adm1Code);
    const overture = match?.division.names.common.en;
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

  const comparison: CountryComparison = {
    countryCode: config.countryCode,
    countryLabel: config.label,
    unitLabel: config.unitLabel,
    releaseId: release.releaseId,
    legacyCount: legacy.length,
    canonicalCount: records.length,
    isoCrosswalkCount: resolved.length,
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
    identityCrosswalks: resolved.map(({ identity, feature, division, matchedBy }) => ({
      projectId: identity.projectId,
      legacyCode: feature.properties.code || "",
      currentCode: division.region || "",
      matchedBy,
    })),
    editorialNameDecisionCount,
  };

  if (
    comparison.runtimeIdChanges.length ||
    comparison.displayNameChanges.length ||
    comparison.acceptedNameKeysAdded.length ||
    comparison.acceptedNameKeysRemoved.length ||
    comparison.arcsSha256Before !== comparison.arcsSha256After
  ) {
    throw new Error(
      `${config.label} migration changed legacy IDs, display names, accepted answers, or geometry arcs.`,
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
    runtimeNamesByAdm1Code,
  };
}
