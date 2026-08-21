import type { CountryComparison, JapanComparison } from "./types";

function valueOrNone(values: string[]) {
  return values.length ? values.map((value) => `\`${value}\``).join(", ") : "None";
}

function renderCountryMigrationReport(
  comparison: CountryComparison,
  identityNotes: string,
  namePolicyNotes: string,
) {
  const englishDifferences = comparison.overtureEnglishNameDifferences.length
    ? comparison.overtureEnglishNameDifferences
        .map(
          (item) =>
            `| ${item.code} | ${item.legacy} | ${item.overture} | Retain legacy display pending editorial review |`,
        )
        .join("\n")
    : "| — | — | — | No differences |";
  const wikidataCorrections = comparison.wikidataCorrections.length
    ? comparison.wikidataCorrections
        .map(
          (item) =>
            `| ${item.code} | ${item.legacy} | ${item.canonical} | ${item.decisionId} |`,
        )
        .join("\n")
    : "| — | — | — | None |";
  const changedIdentityCrosswalks = comparison.identityCrosswalks.filter(
    (item) => item.legacyCode !== item.currentCode,
  );
  const identityCrosswalks = changedIdentityCrosswalks.length
    ? changedIdentityCrosswalks
        .map(
          (item) =>
            `| ${item.projectId} | ${item.legacyCode} | ${item.currentCode} | ${item.matchedBy} |`,
        )
        .join("\n")
    : "| — | — | — | All current ISO codes matched directly |";

  return `# ${comparison.countryLabel} canonical vertical slice

Generated from the explicitly pinned Overture Divisions release
\`${comparison.releaseId}\` and the checked-in Natural Earth runtime data.

## Migration result

| Check | Result |
| --- | ---: |
| Legacy playable ${comparison.unitLabel} | ${comparison.legacyCount} |
| Canonical records | ${comparison.canonicalCount} |
| Project identity crosswalks | ${comparison.isoCrosswalkCount} |
| Wikidata ID agreements | ${comparison.wikidataAgreementCount} |
| Reviewed Wikidata corrections | ${comparison.wikidataCorrections.length} |
| Project-stable IDs attached | ${comparison.canonicalIdsAttached} |
| Overture geometry references retained | ${comparison.overtureGeometryReferenceCount} |
| Pending Overture-only name candidates | ${comparison.pendingOvertureNameCount} |
| Applied editorial name decisions | ${comparison.editorialNameDecisionCount} |

The slice is runtime-equivalent by construction:

- Runtime ID changes: ${comparison.runtimeIdChanges.length}.
- Display-name changes: ${comparison.displayNameChanges.length}.
- Accepted normalized answers added: ${valueOrNone(comparison.acceptedNameKeysAdded)}.
- Accepted normalized answers removed: ${valueOrNone(comparison.acceptedNameKeysRemoved)}.
- Topology arc hash before: \`${comparison.arcsSha256Before}\`.
- Topology arc hash after: \`${comparison.arcsSha256After}\`.

Legacy runtime IDs remain in place so existing localStorage progress survives.
Each migrated feature also carries a project-owned canonical ID, its Overture
GERS cross-reference, the pinned release, and compact typed answer candidates.
The matcher uses those typed candidates for migrated jurisdictions and the
legacy alias fallback everywhere else.

## Geometry decision

The ${comparison.overtureGeometryReferenceCount} Overture land, territorial, or
combined geometry variants are retained as source references and fingerprints
in the canonical records. They are **not** used for the production map yet.
Natural Earth arcs remain byte-equivalent until geometry variants, topology
simplification, islands, and political policy receive a separate visual review.

Overture source timestamps for the matched records range from
\`${comparison.sourceTimestampRange.earliest || "unknown"}\` to
\`${comparison.sourceTimestampRange.latest || "unknown"}\`.

## Project identity crosswalks

| Project ID | Legacy code | Current upstream code | Match evidence |
| --- | --- | --- | --- |
${identityCrosswalks}

${identityNotes}

## Reviewed Wikidata conflicts

| Current ISO code | Legacy Wikidata | Canonical Wikidata | Editorial decision |
| --- | --- | --- | --- |
${wikidataCorrections}

${namePolicyNotes}

## English display-name differences requiring review

These values are stored in the canonical database but do not change prompts or
answer acceptance in this compatibility slice.

| Legacy code | Current runtime | Overture common English | Decision |
| --- | --- | --- | --- |
${englishDifferences}

## Rebuild

Run \`npm run data:canonical\` after rebuilding the legacy topology, or run the
complete \`npm run data\` command. The canonical stage fails closed unless all
${comparison.canonicalCount} project identities resolve once and runtime IDs,
display names, answers, and geometry arcs are unchanged.
`;
}

export function renderJapanMigrationReport(comparison: JapanComparison) {
  return renderCountryMigrationReport(
    comparison,
    "Japan currently crosswalks directly by ISO 3166-2. The registry remains project-owned so later upstream splits, merges, or removals cannot silently replace application identity.",
    "For Hokkaido, the reviewed canonical Wikidata identifier represents the playable prefecture rather than the physical island. The legacy identifier remains in its Natural Earth source snapshot for provenance.",
  );
}

export function renderMexicoMigrationReport(comparison: CountryComparison) {
  return renderCountryMigrationReport(
    comparison,
    "Mexico City is deliberately resolved through shared Wikidata identity and the Natural Earth ADM1 cross-reference. The project ID remains `sq-subdivision-mx-cmx`; neither the retired `MX-DIF` code nor Overture's current `MX-CMX` code is the primary identity.",
    "## Mexico City name and code policy\n\nThe editorial overlay accepts `CDMX` as a genuine, widely used abbreviation. It explicitly rejects `MX-CMX`, `CMX`, and `DF` as quiz answers because they are ISO, administrative, or postal codes. These codes remain represented separately from names. `Ciudad de México`, `Distrito Federal`, `Mexico City`, and `Mexico D.F.` retain their existing runtime behavior.",
  );
}
