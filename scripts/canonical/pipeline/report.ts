import type { JapanComparison } from "./types";

function valueOrNone(values: string[]) {
  return values.length ? values.map((value) => `\`${value}\``).join(", ") : "None";
}

export function renderJapanMigrationReport(comparison: JapanComparison) {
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

  return `# Japan canonical vertical slice

Generated from the explicitly pinned Overture Divisions release
\`${comparison.releaseId}\` and the checked-in Natural Earth runtime data.

## Migration result

| Check | Result |
| --- | ---: |
| Legacy playable prefectures | ${comparison.legacyCount} |
| Canonical records | ${comparison.canonicalCount} |
| ISO 3166-2 crosswalks | ${comparison.isoCrosswalkCount} |
| Wikidata ID agreements | ${comparison.wikidataAgreementCount} |
| Reviewed Wikidata corrections | ${comparison.wikidataCorrections.length} |
| Project-stable IDs attached | ${comparison.canonicalIdsAttached} |
| Overture geometry references retained | ${comparison.overtureGeometryReferenceCount} |
| Pending Overture-only name candidates | ${comparison.pendingOvertureNameCount} |
| Canonical media identity corrections | ${comparison.wikidataCorrections.length} |

The slice is runtime-equivalent by construction:

- Runtime ID changes: ${comparison.runtimeIdChanges.length}.
- Display-name changes: ${comparison.displayNameChanges.length}.
- Accepted normalized answers added: ${valueOrNone(comparison.acceptedNameKeysAdded)}.
- Accepted normalized answers removed: ${valueOrNone(comparison.acceptedNameKeysRemoved)}.
- Topology arc hash before: \`${comparison.arcsSha256Before}\`.
- Topology arc hash after: \`${comparison.arcsSha256After}\`.

Legacy runtime IDs remain in place so existing localStorage progress survives.
Each Japan feature now also carries a project-owned canonical ID, its Overture
GERS cross-reference, the pinned release, and compact typed answer candidates.
The matcher uses those typed candidates for Japan and the legacy alias fallback
for all other jurisdictions.

## Geometry decision

The ${comparison.overtureGeometryReferenceCount} Overture land, territorial, or
combined geometry variants are retained as source references and fingerprints
in the canonical records. They are **not** used for the production map yet.
Natural Earth arcs remain byte-equivalent and continue to render Japan until
the geometry variants, topology simplification, islands, and political policy
receive a separate visual review.

Overture source timestamps for the matched prefectures range from
\`${comparison.sourceTimestampRange.earliest || "unknown"}\` to
\`${comparison.sourceTimestampRange.latest || "unknown"}\`.

## Reviewed identity conflicts

| ISO code | Legacy Wikidata | Canonical Wikidata | Editorial decision |
| --- | --- | --- | --- |
${wikidataCorrections}

For Hokkaido, the legacy identifier represents the physical island while the
canonical identifier represents the playable prefectural administration. The
legacy value remains available in its Natural Earth source snapshot and the
runtime keeps the legacy field for compatibility; \`canonical_wikidata_id\`
carries the reviewed administrative identity and is preferred by the media
builder, native-name enrichment, and UI media lookup.

## English display-name differences requiring review

These are stored in the canonical database but do not change prompts or answer
acceptance in this compatibility slice.

| ISO code | Current runtime | Overture common English | Decision |
| --- | --- | --- | --- |
${englishDifferences}

## Rebuild

Run \`npm run data:canonical\` after rebuilding the legacy topology, or run the
complete \`npm run data\` command. The canonical stage fails closed unless all
47 ISO crosswalks remain complete and runtime IDs, display names, answers, and
geometry arcs are unchanged.
`;
}
