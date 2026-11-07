# Japan canonical vertical slice

Generated from the explicitly pinned Overture Divisions release
`2026-08-19.0` and the checked-in Natural Earth runtime data.

## Migration result

| Check | Result |
| --- | ---: |
| Legacy playable prefectures | 47 |
| Canonical records | 47 |
| Project identity crosswalks | 47 |
| Wikidata ID agreements | 46 |
| Reviewed Wikidata corrections | 1 |
| Project-stable IDs attached | 47 |
| Overture geometry references retained | 86 |
| Pending Overture-only name candidates | 5 |
| Applied editorial name decisions | 0 |

The slice is runtime-equivalent by construction:

- Runtime ID changes: 0.
- Display-name changes: 0.
- Accepted normalized answers added: None.
- Accepted normalized answers removed: None.
- Topology arc hash before: `6ce7148b0f0ce86185dde9a9f5d52de3734b97b70f82bd5d85c788860af09517`.
- Topology arc hash after: `6ce7148b0f0ce86185dde9a9f5d52de3734b97b70f82bd5d85c788860af09517`.

Legacy runtime IDs remain in place so existing localStorage progress survives.
Each migrated feature also carries a project-owned canonical ID, its Overture
GERS cross-reference, the pinned release, and compact typed answer candidates.
The matcher uses those typed candidates for migrated jurisdictions and the
legacy alias fallback everywhere else.

## Geometry decision

The 86 Overture land, territorial, or
combined geometry variants are retained as source references and fingerprints
in the canonical records. They are **not** used for the production map yet.
Natural Earth arcs remain byte-equivalent until geometry variants, topology
simplification, islands, and political policy receive a separate visual review.

Overture source timestamps for the matched records range from
`2026-05-19T01:10:20Z` to
`2026-07-23T06:19:23Z`.

## Project identity crosswalks

| Project ID | Legacy code | Current upstream code | Match evidence |
| --- | --- | --- | --- |
| — | — | — | All current ISO codes matched directly |

Japan currently crosswalks directly by ISO 3166-2. The registry remains project-owned so later upstream splits, merges, or removals cannot silently replace application identity.

## Reviewed Wikidata conflicts

| Current ISO code | Legacy Wikidata | Canonical Wikidata | Editorial decision |
| --- | --- | --- | --- |
| JP-01 | Q35581 | Q1037393 | editorial-jp-hokkaido-wikidata-v1 |

For Hokkaido, the reviewed canonical Wikidata identifier represents the playable prefecture rather than the physical island. The legacy identifier remains in its Natural Earth source snapshot for provenance.

## English display-name differences requiring review

These values are stored in the canonical database but do not change prompts or
answer acceptance in this compatibility slice.

| Legacy code | Current runtime | Overture common English | Decision |
| --- | --- | --- | --- |
| JP-01 | Hokkaidō | Hokkaido Prefecture | Retain legacy display pending editorial review |

## Rebuild

Run `npm run data:canonical` after rebuilding the legacy topology, or run the
complete `npm run data` command. The canonical stage fails closed unless all
47 project identities resolve once and runtime IDs,
display names, answers, and geometry arcs are unchanged.
