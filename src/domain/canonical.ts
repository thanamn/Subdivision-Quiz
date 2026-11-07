import { normalizeGuess } from "../geo/normalization";

export type NameKind =
  | "canonical"
  | "official"
  | "common"
  | "alternate"
  | "historical"
  | "romanization"
  | "abbreviation"
  | "postal-code"
  | "iso-code"
  | "administrative-code";

export type SourceReference = {
  sourceId: string;
  release?: string;
  recordId?: string;
  propertyPath?: string;
  url?: string;
  license?: string;
  sourceTimestamp?: string;
  retrievedAt?: string;
};

export type EditorialNameDecision = {
  decision: "accept" | "reject";
  reason: string;
  reviewedAt: string;
  decisionId?: string;
};

export type TypedNameCandidate = {
  value: string;
  language?: string;
  script?: string;
  kind: NameKind;
  acceptedAsAnswer: boolean;
  displayEligible: boolean;
  perspectives?: string[];
  validity?: {
    from?: string;
    to?: string;
  };
  provenance: SourceReference[];
  editorialDecision?: EditorialNameDecision;
};

/** Compact typed-name payload emitted into runtime assets after policy is applied. */
export type RuntimeNameCandidate = Pick<
  TypedNameCandidate,
  | "value"
  | "language"
  | "script"
  | "kind"
  | "acceptedAsAnswer"
  | "displayEligible"
>;

export type ExternalIdentifier = {
  system:
    | "overture-gers"
    | "wikidata"
    | "iso-3166-2"
    | "iso-3166-1-alpha-2"
    | "osm-relation"
    | "natural-earth-adm1"
    | "official";
  value: string;
};

export type CanonicalCode = {
  value: string;
  provenance: SourceReference[];
  validity?: {
    from?: string;
    to?: string;
  };
};

export type CanonicalRelationship = {
  targetId: string;
  role: "default-parent" | "alternate-parent" | "sovereign" | "administered-by";
  perspectives?: string[];
  provenance: SourceReference[];
  validity?: {
    from?: string;
    to?: string;
  };
};

export type CanonicalGeometryReference = {
  id: string;
  source: SourceReference;
  variant:
    | "land"
    | "territorial"
    | "land-and-territorial"
    | "unrecorded"
    | "boundary"
    | "point"
    | "legacy";
  availability?: "embedded-runtime" | "external" | "reference-only";
  bbox?: [number, number, number, number];
  geometryType?: string;
  vertexCount?: number;
  sha256?: string;
};

export type CanonicalRecord = {
  id: string;
  status: "active" | "historical" | "proposed" | "excluded";
  identifiers: ExternalIdentifier[];
  codes?: {
    postal?: CanonicalCode[];
    administrative?: CanonicalCode[];
  };
  names: TypedNameCandidate[];
  administration: {
    countryCodes: string[];
    level?: number;
    localType?: TypedNameCandidate[];
  };
  relationships: {
    administrativeParents: CanonicalRelationship[];
    sovereigns: CanonicalRelationship[];
    geographicRegions: string[];
    quizCollections: string[];
  };
  geometryReferences?: CanonicalGeometryReference[];
  politicalPerspectives?: Array<{
    mode: "accepted-by" | "disputed-by" | "manual-review";
    entities: string[];
    provenance: SourceReference[];
  }>;
  validity?: {
    from?: string;
    to?: string;
  };
  fieldProvenance: Record<string, SourceReference[]>;
  sourceSnapshots: SourceReference[];
  review: {
    reason: string;
    reviewedAt: string;
    sourceUrl?: string;
    sourceLicense?: string;
  };
};

export type CanonicalRecordDocument = {
  schemaVersion: string;
  databaseLicense?: string;
  databaseLicenseUrl?: string;
  records: CanonicalRecord[];
};

export type NameClassificationContext = {
  identifiers?: ExternalIdentifier[];
  postalCodes?: string[];
};

export type NameRejection = {
  value: string;
  language?: string;
  kind?: NameKind;
  reason: string;
};

export type NameOverlay = {
  add?: TypedNameCandidate[];
  reject?: NameRejection[];
};

export type AppliedNameOverlay = {
  names: TypedNameCandidate[];
  unmatchedRejections: NameRejection[];
};

export type PrecedenceLayer =
  | "legacy-fallback"
  | "overture-candidate"
  | "authoritative-enrichment"
  | "jurisdiction-policy"
  | "editorial-decision";

export type LayeredValue<T> = {
  value: T;
  layer: PrecedenceLayer;
  sourceId: string;
};

export type ResolvedCanonicalValue<T> = {
  value?: T;
  layer?: PrecedenceLayer;
  sourceIds: string[];
  conflicts: LayeredValue<T>[];
};

const CODE_NAME_KINDS = new Set<NameKind>([
  "postal-code",
  "iso-code",
  "administrative-code",
]);

const PRECEDENCE_RANK: Record<PrecedenceLayer, number> = {
  "legacy-fallback": 0,
  "overture-candidate": 1,
  "authoritative-enrichment": 2,
  "jurisdiction-policy": 3,
  "editorial-decision": 4,
};

function compactForCodeComparison(value: string) {
  return normalizeGuess(value).replace(/\s+/g, "");
}

function identifierCodeCandidates(identifier: ExternalIdentifier) {
  if (
    identifier.system !== "iso-3166-2" &&
    identifier.system !== "iso-3166-1-alpha-2" &&
    identifier.system !== "official"
  ) {
    return [];
  }

  const candidates = [
    {
      kind:
        identifier.system === "iso-3166-2"
          ? ("iso-code" as const)
          : ("administrative-code" as const),
      value: identifier.value,
    },
  ];
  const separatorIndex = identifier.value.lastIndexOf("-");

  if (separatorIndex >= 0 && separatorIndex < identifier.value.length - 1) {
    candidates.push({
      kind: "administrative-code",
      value: identifier.value.slice(separatorIndex + 1),
    });
  }

  return candidates;
}

/**
 * Corrects upstream name typing when a candidate is actually a stored code.
 * Length is deliberately irrelevant: genuine short place names remain names.
 */
export function classifyNameCandidateKind(
  value: string,
  suggestedKind: NameKind,
  context: NameClassificationContext = {},
): NameKind {
  const compact = compactForCodeComparison(value);

  for (const postalCode of context.postalCodes || []) {
    if (compact && compact === compactForCodeComparison(postalCode)) {
      return "postal-code";
    }
  }

  for (const identifier of context.identifiers || []) {
    for (const candidate of identifierCodeCandidates(identifier)) {
      if (compact && compact === compactForCodeComparison(candidate.value)) {
        return candidate.kind;
      }
    }
  }

  return suggestedKind;
}

/** Codes are rejected by default even if an upstream source marked them true. */
export function isQuizAnswerCandidate(candidate: TypedNameCandidate) {
  if (!candidate.acceptedAsAnswer) {
    return false;
  }

  if (!CODE_NAME_KINDS.has(candidate.kind)) {
    return true;
  }

  return candidate.editorialDecision?.decision === "accept";
}

function nameKey(candidate: Pick<TypedNameCandidate, "value" | "language" | "kind">) {
  return [
    compactForCodeComparison(candidate.value),
    candidate.language || "",
    candidate.kind,
  ].join("|");
}

function rejectionMatches(candidate: TypedNameCandidate, rejection: NameRejection) {
  return (
    compactForCodeComparison(candidate.value) ===
      compactForCodeComparison(rejection.value) &&
    (!rejection.language || rejection.language === candidate.language) &&
    (!rejection.kind || rejection.kind === candidate.kind)
  );
}

/**
 * Applies editorial names after every source import. Additions replace an
 * identical source candidate, and rejections remain explicit metadata.
 */
export function applyNameOverlay(
  importedNames: TypedNameCandidate[],
  overlay: NameOverlay,
  decision: { id: string; reviewedAt: string },
): AppliedNameOverlay {
  const names = new Map(
    importedNames.map((candidate) => [nameKey(candidate), { ...candidate }]),
  );

  for (const addition of overlay.add || []) {
    names.set(nameKey(addition), {
      ...addition,
      editorialDecision: addition.editorialDecision || {
        decision: addition.acceptedAsAnswer ? "accept" : "reject",
        reason: "Explicit project editorial name decision.",
        reviewedAt: decision.reviewedAt,
        decisionId: decision.id,
      },
    });
  }

  const unmatchedRejections: NameRejection[] = [];
  for (const rejection of overlay.reject || []) {
    let matched = false;

    for (const [key, candidate] of names) {
      if (!rejectionMatches(candidate, rejection)) {
        continue;
      }

      matched = true;
      names.set(key, {
        ...candidate,
        acceptedAsAnswer: false,
        editorialDecision: {
          decision: "reject",
          reason: rejection.reason,
          reviewedAt: decision.reviewedAt,
          decisionId: decision.id,
        },
      });
    }

    if (!matched) {
      unmatchedRejections.push(rejection);
    }
  }

  return {
    names: [...names.values()],
    unmatchedRejections,
  };
}

function stableValue(value: unknown): string {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }

  if (Array.isArray(value)) {
    return `[${value.map(stableValue).join(",")}]`;
  }

  return `{${Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, item]) => `${JSON.stringify(key)}:${stableValue(item)}`)
    .join(",")}}`;
}

/** Resolves one field and reports equal-precedence disagreements for review. */
export function resolveCanonicalValue<T>(
  candidates: LayeredValue<T>[],
): ResolvedCanonicalValue<T> {
  if (!candidates.length) {
    return { sourceIds: [], conflicts: [] };
  }

  const ranked = [...candidates].sort(
    (left, right) => PRECEDENCE_RANK[right.layer] - PRECEDENCE_RANK[left.layer],
  );
  const topRank = PRECEDENCE_RANK[ranked[0].layer];
  const top = ranked.filter((candidate) => PRECEDENCE_RANK[candidate.layer] === topRank);
  const selected = top[0];
  const selectedValue = stableValue(selected.value);
  const conflicts = top.filter(
    (candidate) => stableValue(candidate.value) !== selectedValue,
  );

  return {
    value: selected.value,
    layer: selected.layer,
    sourceIds: top
      .filter((candidate) => stableValue(candidate.value) === selectedValue)
      .map((candidate) => candidate.sourceId),
    conflicts,
  };
}

export function validateTypedNames(names: TypedNameCandidate[]) {
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const name of names) {
    const key = nameKey(name);
    if (seen.has(key)) {
      errors.push(`Duplicate typed name: ${name.value} (${name.kind})`);
    }
    seen.add(key);

    if (!name.value.trim()) {
      errors.push("Typed names cannot be empty.");
    }
    if (!name.provenance.length) {
      errors.push(`Typed name lacks provenance: ${name.value}`);
    }
    if (
      CODE_NAME_KINDS.has(name.kind) &&
      name.acceptedAsAnswer &&
      name.editorialDecision?.decision !== "accept"
    ) {
      errors.push(
        `Code-like name requires an explicit editorial acceptance: ${name.value}`,
      );
    }
  }

  return errors;
}
