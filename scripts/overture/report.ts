import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  applyNameOverlay,
  classifyNameCandidateKind,
  isQuizAnswerCandidate,
  type ExternalIdentifier,
  type NameKind,
  type TypedNameCandidate,
} from "../../src/domain/canonical";
import type { SubdivisionFeature } from "../../src/domain/types";
import { normalizeGuess } from "../../src/geo/normalization";
import { loadAdmin1Topology } from "../../src/geo/topology";
import type { CountryRegionLookup } from "../../src/geo/topologyTypes";

type SourceSummary = {
  latestUpdateTime: string | null;
  osmRelationIds: string[];
};

type GeometryVariant = {
  variant: "land" | "territorial" | "land-and-territorial";
  vertexCount: number | null;
};

type OvertureDivision = {
  overtureId: string;
  names: {
    primary: string | null;
    common: Record<string, string>;
    rules: Array<{
      value: string | null;
      variant: string | null;
      language: string | null;
    }>;
    ruleCount: number;
  };
  subtype: string;
  country: string;
  region: string | null;
  adminLevel: number | null;
  perspectives: unknown;
  wikidata: string | null;
  sourceSummary: SourceSummary;
  geometryVariants: GeometryVariant[];
};

type BakeoffJurisdiction = {
  id: string;
  label: string;
  selection: {
    countryCodes: string[];
    matchWikidataIds: string[];
    legacyCountryCodes: string[];
    playableSubtypes: string[];
    adminLevels: number[];
  };
  focus: string;
  levelSummary: Array<{
    country: string;
    subtype: string;
    adminLevel: number | null;
    count: number;
  }>;
  divisions: OvertureDivision[];
  boundarySummary: {
    count: number;
    disputedCount: number;
    perspectiveCount: number;
  };
};

type BakeoffDocument = {
  source: {
    releaseId: string;
    calendarSchemaVersion: string;
    stacSchemaVersion: string | null;
    queriedAt: string;
    duckdbVersion: string;
    license: string;
  };
  query: {
    countryCodes: string[];
    limitations: string[];
  };
  jurisdictions: BakeoffJurisdiction[];
};

type CrosswalkSummary = {
  matchedByCode: number;
  matchedByWikidata: number;
  matchedByName: number;
  unmatchedLegacy: SubdivisionFeature[];
  unmatchedOverture: OvertureDivision[];
};

const scriptPath = fileURLToPath(import.meta.url);
const defaultRoot = path.resolve(path.dirname(scriptPath), "../..");

function readJson<T>(filePath: string) {
  return JSON.parse(readFileSync(filePath, "utf8")) as T;
}

function legacyFeaturesFor(
  allFeatures: SubdivisionFeature[],
  jurisdiction: BakeoffJurisdiction,
) {
  const legacyCodes = new Set(jurisdiction.selection.legacyCountryCodes);
  if (legacyCodes.size) {
    return allFeatures.filter((feature) =>
      legacyCodes.has(feature.properties.countryCode),
    );
  }

  const wikidataIds = new Set(jurisdiction.selection.matchWikidataIds);
  if (wikidataIds.size) {
    return allFeatures.filter((feature) =>
      wikidataIds.has(feature.properties.wikidataId || ""),
    );
  }

  const countryCodes = new Set(jurisdiction.selection.countryCodes);
  return allFeatures.filter((feature) =>
    countryCodes.has(feature.properties.countryIso2 || ""),
  );
}

function playableDivisions(jurisdiction: BakeoffJurisdiction) {
  const subtypes = new Set(jurisdiction.selection.playableSubtypes);
  const adminLevels = new Set(jurisdiction.selection.adminLevels);

  return jurisdiction.divisions.filter(
    (division) =>
      subtypes.has(division.subtype) &&
      division.adminLevel !== null &&
      adminLevels.has(division.adminLevel),
  );
}

function overtureNameValues(division: OvertureDivision) {
  return [
    division.names.primary,
    ...Object.values(division.names.common),
    ...division.names.rules.map((rule) => rule.value),
  ].filter((value): value is string => Boolean(value));
}

function crosswalk(
  legacy: SubdivisionFeature[],
  overture: OvertureDivision[],
): CrosswalkSummary {
  const remaining = new Set(legacy);
  let matchedByCode = 0;
  let matchedByWikidata = 0;
  let matchedByName = 0;
  const unmatchedOverture: OvertureDivision[] = [];

  for (const division of overture) {
    let match = division.region
      ? [...remaining].find(
          (feature) => feature.properties.code === division.region,
        )
      : undefined;
    if (match) {
      matchedByCode += 1;
      remaining.delete(match);
      continue;
    }

    match = division.wikidata
      ? [...remaining].find(
          (feature) => feature.properties.wikidataId === division.wikidata,
        )
      : undefined;
    if (match) {
      matchedByWikidata += 1;
      remaining.delete(match);
      continue;
    }

    const normalizedNames = new Set(
      overtureNameValues(division).map(normalizeGuess).filter(Boolean),
    );
    match = [...remaining].find((feature) =>
      feature.properties.aliases.some((alias) =>
        normalizedNames.has(normalizeGuess(alias)),
      ),
    );
    if (match) {
      matchedByName += 1;
      remaining.delete(match);
      continue;
    }

    unmatchedOverture.push(division);
  }

  return {
    matchedByCode,
    matchedByWikidata,
    matchedByName,
    unmatchedLegacy: [...remaining],
    unmatchedOverture,
  };
}

function compactList(values: string[], limit = 10) {
  if (!values.length) {
    return "none";
  }

  const shown = values.slice(0, limit).join(", ");
  const remainder = values.length - limit;
  return remainder > 0 ? `${shown}, and ${remainder} more` : shown;
}

function sourceTimestamp(divisions: OvertureDivision[]) {
  const timestamps = divisions
    .map((division) => division.sourceSummary.latestUpdateTime)
    .filter((value): value is string => Boolean(value));
  return timestamps.sort().at(-1) || "not reported";
}

function reviewFinding(id: string) {
  const findings: Record<string, string> = {
    japan:
      "Counts and identifiers align well; retain a routine name/geometry review before migration.",
    "united-states-and-territories":
      "The 51 US regions align, but dependencies and their subregions sit at different hierarchy depths; collections must be explicit.",
    "france-and-overseas":
      "Natural Earth and Overture select fundamentally different levels. France and every overseas hierarchy require separate policy decisions.",
    "vietnam-2025":
      "The 34-unit count aligns with the project override; crosswalk IDs and local display-name policy still need review.",
    indonesia:
      "Overture exposes the current 38 provinces while the legacy runtime has 33; the five additions require identity and geometry review.",
    "small-island-edge-cases":
      "Singapore has five region candidates; Vatican City has no first-level region and needs a one/no-subdivision product decision.",
    cyprus:
      "Overture has six districts, but the queried divisions and boundaries carry no perspective metadata; do not infer neutrality.",
    "western-sahara":
      "The record is placed under Morocco and has no perspective metadata. This must remain a manual political-policy review case.",
    mexico:
      "The 32-entity level aligns. Typed name policy is still required to accept CDMX while rejecting ISO/postal/code forms.",
  };
  return findings[id] || "Manual review required before migration.";
}

function suggestedNameKind(variant: string | null): NameKind {
  if (variant === "short") {
    return "abbreviation";
  }
  if (variant === "official") {
    return "official";
  }
  return "alternate";
}

function nameOverlayEvidence(
  root: string,
  bakeoff: BakeoffDocument,
  allFeatures: SubdivisionFeature[],
) {
  const overlay = readJson<{
    decisions: Array<{
      id: string;
      target: {
        projectId: string;
        externalIdentifiers: ExternalIdentifier[];
      };
      names: {
        add: TypedNameCandidate[];
        reject: Array<{
          value: string;
          language?: string;
          kind?: NameKind;
          reason: string;
        }>;
      };
      review: { reviewedAt: string };
    }>;
  }>(path.join(root, "data/canonical/editorial/overlays.json"));
  const decision = overlay.decisions.find(
    (item) => item.id === "editorial-mx-cdmx-answer-policy-v1",
  );
  if (!decision) {
    throw new Error("Mexico City editorial decision is missing");
  }

  const overtureId = decision.target.externalIdentifiers.find(
    (identifier) => identifier.system === "overture-gers",
  )?.value;
  const mexicoCity = bakeoff.jurisdictions
    .flatMap((jurisdiction) => jurisdiction.divisions)
    .find((division) => division.overtureId === overtureId);
  if (!mexicoCity) {
    throw new Error("Pinned Overture extract no longer contains Mexico City");
  }

  const currentMexicoCity = allFeatures.find(
    (feature) =>
      feature.properties.code === "MX-CMX" ||
      feature.properties.wikidataId === "Q1489",
  );
  const identifiers: ExternalIdentifier[] = mexicoCity.region
    ? [{ system: "iso-3166-2", value: mexicoCity.region }]
    : [];
  const sourceReference = [
    {
      sourceId: "overture-divisions",
      release: bakeoff.source.releaseId,
      recordId: mexicoCity.overtureId,
      retrievedAt: bakeoff.source.queriedAt,
    },
  ];
  const imported: TypedNameCandidate[] = [];
  if (mexicoCity.names.primary) {
    imported.push({
      value: mexicoCity.names.primary,
      language: "es",
      kind: "canonical",
      acceptedAsAnswer: true,
      displayEligible: true,
      provenance: sourceReference,
    });
  }
  for (const [language, value] of Object.entries(mexicoCity.names.common)) {
    imported.push({
      value,
      language,
      kind: classifyNameCandidateKind(value, "common", {
        identifiers,
        postalCodes: [currentMexicoCity?.properties.postal || ""],
      }),
      acceptedAsAnswer: true,
      displayEligible: language === "en",
      provenance: sourceReference,
    });
  }
  for (const rule of mexicoCity.names.rules) {
    if (!rule.value) {
      continue;
    }
    imported.push({
      value: rule.value,
      language: rule.language || undefined,
      kind: classifyNameCandidateKind(
        rule.value,
        suggestedNameKind(rule.variant),
        {
          identifiers,
          postalCodes: [currentMexicoCity?.properties.postal || ""],
        },
      ),
      acceptedAsAnswer: true,
      displayEligible: false,
      provenance: sourceReference,
    });
  }
  if (mexicoCity.region) {
    imported.push({
      value: mexicoCity.region,
      kind: "iso-code",
      acceptedAsAnswer: false,
      displayEligible: false,
      provenance: sourceReference,
    });
    imported.push({
      value: mexicoCity.region.split("-").at(-1) || mexicoCity.region,
      kind: "administrative-code",
      acceptedAsAnswer: false,
      displayEligible: false,
      provenance: sourceReference,
    });
  }

  const applied = applyNameOverlay(imported, decision.names, {
    id: decision.id,
    reviewedAt: decision.review.reviewedAt,
  });
  const probes = ["CDMX", "MX-CMX", "CMX", "D.F."];
  const outcomes = probes.map((probe) => {
    const normalized = normalizeGuess(probe);
    const name = applied.names
      .filter((candidate) => normalizeGuess(candidate.value) === normalized)
      .sort((left, right) =>
        Number(Boolean(right.editorialDecision)) -
        Number(Boolean(left.editorialDecision)),
      )[0];
    return {
      probe,
      kind: name?.kind || "missing",
      outcome: name && isQuizAnswerCandidate(name) ? "accepted" : "rejected",
      decisionId: name?.editorialDecision?.decisionId || "source default",
    };
  });

  return {
    projectId: decision.target.projectId,
    overtureId: mexicoCity.overtureId,
    outcomes,
    unmatchedRejections: applied.unmatchedRejections,
  };
}

/**
 * Countries whose Natural Earth rows were replaced keep a retained legacy
 * snapshot. The bake-off compares Overture against that legacy source, not
 * against the already-replaced runtime.
 */
function withLegacySnapshots(
  root: string,
  features: SubdivisionFeature[],
  countryRegions: CountryRegionLookup,
) {
  const directory = path.join(root, "data/canonical/legacy");
  if (!existsSync(directory)) {
    return features;
  }

  let result = features;
  for (const file of readdirSync(directory).filter((name) =>
    name.endsWith(".natural-earth.json"),
  )) {
    const snapshot = readJson<{
      countryCode: string;
      features: Array<{ properties: Record<string, unknown> }>;
    }>(path.join(directory, file));
    const legacyTopology = {
      type: "Topology",
      arcs: [],
      objects: {
        legacy: {
          type: "GeometryCollection",
          geometries: snapshot.features.map((feature) => ({
            type: null,
            properties: feature.properties,
          })),
        },
      },
    };
    result = [
      ...result.filter((feature) => feature.properties.countryCode !== snapshot.countryCode),
      ...loadAdmin1Topology(legacyTopology, countryRegions),
    ];
  }

  return result;
}

export function buildBakeoffReport(root = defaultRoot) {
  const bakeoff = readJson<BakeoffDocument>(
    path.join(
      root,
      "data/canonical/bakeoff/overture-2026-08-19.0.json",
    ),
  );
  const topology = readJson<unknown>(
    path.join(root, "public/data/admin1.topo.json"),
  );
  const countryRegions = readJson<CountryRegionLookup>(
    path.join(root, "public/data/country-regions.json"),
  );
  const allFeatures = withLegacySnapshots(
    root,
    loadAdmin1Topology(topology, countryRegions),
    countryRegions,
  );
  const totalCandidates = bakeoff.jurisdictions.reduce(
    (sum, jurisdiction) => sum + jurisdiction.divisions.length,
    0,
  );
  const totalGeometryVariants = bakeoff.jurisdictions.reduce(
    (sum, jurisdiction) =>
      sum +
      jurisdiction.divisions.reduce(
        (divisionSum, division) =>
          divisionSum + division.geometryVariants.length,
        0,
      ),
    0,
  );
  const totalBoundaries = bakeoff.jurisdictions.reduce(
    (sum, jurisdiction) => sum + jurisdiction.boundarySummary.count,
    0,
  );

  const summaries = bakeoff.jurisdictions.map((jurisdiction) => {
    const legacy = legacyFeaturesFor(allFeatures, jurisdiction);
    const playable = playableDivisions(jurisdiction);
    return {
      jurisdiction,
      legacy,
      playable,
      crosswalk: crosswalk(legacy, playable),
    };
  });
  const overlayEvidence = nameOverlayEvidence(root, bakeoff, allFeatures);

  const lines = [
    "# Overture Divisions representative bake-off",
    "",
    `Generated from pinned release \`${bakeoff.source.releaseId}\` on ${bakeoff.source.queriedAt}. ` +
      `The release calendar reports schema \`${bakeoff.source.calendarSchemaVersion}\`; ` +
      `the exact STAC catalog reports \`${String(bakeoff.source.stacSchemaVersion)}\`.`,
    "",
    `This review extract contains ${totalCandidates} division candidates, ${totalGeometryVariants} ` +
      `land/territorial geometry fingerprints, and ${totalBoundaries} internal boundary records ` +
      `across ${bakeoff.jurisdictions.length} representative cases. It is ODbL-1.0 data. ` +
      "No production runtime asset or quiz behavior uses it yet.",
    "",
    "## Comparison summary",
    "",
    "| Case | Current runtime | Overture playable candidates | Direct crosswalks | Geometry variants | Result |",
    "| --- | ---: | ---: | ---: | ---: | --- |",
  ];

  for (const summary of summaries) {
    const matched =
      summary.crosswalk.matchedByCode +
      summary.crosswalk.matchedByWikidata +
      summary.crosswalk.matchedByName;
    const alwaysPolicyReview = new Set(["cyprus", "western-sahara"]);
    const structurallyAligned =
      summary.legacy.length === summary.playable.length &&
      !summary.crosswalk.unmatchedLegacy.length &&
      !summary.crosswalk.unmatchedOverture.length &&
      !alwaysPolicyReview.has(summary.jurisdiction.id);
    lines.push(
      `| ${summary.jurisdiction.label} | ${summary.legacy.length} | ${summary.playable.length} | ` +
        `${matched} | ${summary.playable.reduce((sum, division) => sum + division.geometryVariants.length, 0)} | ` +
        `${structurallyAligned ? "Structurally aligned; review" : "Policy/diff review required"} |`,
    );
  }

  lines.push(
    "",
    "Direct crosswalks prefer ISO 3166-2, then Wikidata, then normalized names. A direct match is evidence for review, not automatic canonical identity.",
    "",
    "## Case findings",
  );

  for (const summary of summaries) {
    const { jurisdiction, legacy, playable } = summary;
    const geometry = playable.flatMap((division) => division.geometryVariants);
    const noGeometry = playable.filter(
      (division) => !division.geometryVariants.length,
    );
    const missingRegion = playable.filter((division) => !division.region);
    const missingWikidata = playable.filter((division) => !division.wikidata);
    const perspectiveDivisions = jurisdiction.divisions.filter(
      (division) => division.perspectives != null,
    );
    const dependencyCount = jurisdiction.divisions.filter(
      (division) => division.subtype === "dependency",
    ).length;
    const matched =
      summary.crosswalk.matchedByCode +
      summary.crosswalk.matchedByWikidata +
      summary.crosswalk.matchedByName;

    lines.push(
      "",
      `### ${jurisdiction.label}`,
      "",
      jurisdiction.focus,
      "",
      `- Counts: current runtime ${legacy.length}; selected Overture level ${playable.length}; ` +
        `${dependencyCount} dependency records are present outside or above that selected level.`,
      `- Source levels: ${compactList(
        jurisdiction.levelSummary.map(
          (item) =>
            `${item.country} ${item.subtype} L${item.adminLevel ?? "?"}=${item.count}`,
        ),
        14,
      )}.`,
      `- Crosswalk: ${matched} direct matches (${summary.crosswalk.matchedByCode} ISO, ` +
        `${summary.crosswalk.matchedByWikidata} Wikidata, ${summary.crosswalk.matchedByName} name).`,
      `- Legacy-only sample: ${compactList(
        summary.crosswalk.unmatchedLegacy.map((feature) => feature.properties.name),
      )}.`,
      `- Overture-only sample: ${compactList(
        summary.crosswalk.unmatchedOverture.map(
          (division) => division.names.common.en || division.names.primary || division.overtureId,
        ),
      )}.`,
      `- Geometry: ${geometry.length} variants (${geometry.filter((item) => item.variant === "land").length} land, ` +
        `${geometry.filter((item) => item.variant === "territorial").length} territorial, ` +
        `${geometry.filter((item) => item.variant === "land-and-territorial").length} combined); ` +
        `${noGeometry.length} playable divisions lack an area in this extract.`,
      `- Identifiers: ${missingRegion.length} lack an ISO-like region code; ${missingWikidata.length} lack Wikidata IDs.`,
      `- Perspective/adjacency: ${perspectiveDivisions.length} divisions carry perspectives; ` +
        `${jurisdiction.boundarySummary.disputedCount} of ${jurisdiction.boundarySummary.count} internal boundaries are flagged disputed ` +
        `and ${jurisdiction.boundarySummary.perspectiveCount} carry perspective metadata.`,
      `- Latest contributing-source timestamp in selected rows: ${sourceTimestamp(playable)}.`,
      `- Review conclusion: ${reviewFinding(jurisdiction.id)}`,
    );
  }

  lines.push(
    "",
    "## Editorial overlay survival proof",
    "",
    `The current Overture Mexico City record \`${overlayEvidence.overtureId}\` was reimported, then the separate editorial decision was reapplied to stable project ID \`${overlayEvidence.projectId}\`.`,
    "",
    "| Candidate | Typed kind | Quiz result | Decision source |",
    "| --- | --- | --- | --- |",
    ...overlayEvidence.outcomes.map(
      (outcome) =>
        `| ${outcome.probe} | ${outcome.kind} | ${outcome.outcome} | ${outcome.decisionId} |`,
    ),
    "",
    `Unmatched editorial rejections: ${overlayEvidence.unmatchedRejections.length}. ` +
      "A nonzero value is a refresh conflict requiring review, not a reason to discard the decision.",
    "",
    "## Decision gates before migration",
    "",
    "1. Approve a jurisdiction policy and political perspective for each case; Overture subtype/admin level is only a candidate.",
    "2. Resolve every unmatched/duplicate crosswalk and retain project IDs across source changes.",
    "3. Review land versus territorial geometry choice, topology, small-place playability, and source freshness.",
    "4. Expand typed-name import beyond this compact extract and review code/abbreviation classification.",
    "5. Complete per-entity media coverage and per-asset licensing; this extract reports linkage IDs, not media rights.",
    "6. Retain reviewed derivative inputs before Overture's public release-retention window expires.",
    "",
    "## Query limitations",
    "",
    ...bakeoff.query.limitations.map((limitation) => `- ${limitation}`),
    "- Geometry comparison in this iteration uses variant metadata, bounding boxes, vertex counts, and WKB hashes. Visual/topological QA is a later review step.",
    "- The extract intentionally does not resolve the release calendar/STAC schema-version inconsistency.",
    "",
  );

  return lines.join("\n");
}

export function writeBakeoffReport(root = defaultRoot) {
  const report = buildBakeoffReport(root);
  const outputPath = path.join(
    root,
    "docs/data-foundation/overture-bakeoff.md",
  );
  writeFileSync(outputPath, report, "utf8");
  console.log(`Wrote ${path.relative(root, outputPath)}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  writeBakeoffReport();
}
