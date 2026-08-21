# Japan canonical vertical slice

Generated from the explicitly pinned Overture Divisions release
`2026-08-19.0` and the checked-in Natural Earth runtime data.

## Migration result

| Check | Result |
| --- | ---: |
| Legacy playable prefectures | 47 |
| Canonical records | 47 |
| ISO 3166-2 crosswalks | 47 |
| Wikidata ID agreements | 46 |
| Reviewed Wikidata corrections | 1 |
| Project-stable IDs attached | 47 |
| Overture geometry references retained | 86 |
| Pending Overture-only name candidates | 5 |
| Canonical media identity corrections | 1 |

The slice is runtime-equivalent by construction:

- Runtime ID changes: 0.
- Display-name changes: 0.
- Accepted normalized answers added: None.
- Accepted normalized answers removed: None.
- Topology arc hash before: `c0fbe112c63fc1e39d1316a9e2b025a6ef269616e92cd81cdac066bef45c7973`.
- Topology arc hash after: `c0fbe112c63fc1e39d1316a9e2b025a6ef269616e92cd81cdac066bef45c7973`.

Legacy runtime IDs remain in place so existing localStorage progress survives.
Each Japan feature now also carries a project-owned canonical ID, its Overture
GERS cross-reference, the pinned release, and compact typed answer candidates.
The matcher uses those typed candidates for Japan and the legacy alias fallback
for all other jurisdictions.

## Geometry decision

The 86 Overture land, territorial, or
combined geometry variants are retained as source references and fingerprints
in the canonical records. They are **not** used for the production map yet.
Natural Earth arcs remain byte-equivalent and continue to render Japan until
the geometry variants, topology simplification, islands, and political policy
receive a separate visual review.

Overture source timestamps for the matched prefectures range from
`2026-05-19T01:10:20Z` to
`2026-07-23T06:19:23Z`.

## Reviewed identity conflicts

| ISO code | Legacy Wikidata | Canonical Wikidata | Editorial decision |
| --- | --- | --- | --- |
| JP-01 | Q35581 | Q1037393 | editorial-jp-hokkaido-wikidata-v1 |

For Hokkaido, the legacy identifier represents the physical island while the
canonical identifier represents the playable prefectural administration. The
legacy value remains available in its Natural Earth source snapshot and the
runtime keeps the legacy field for compatibility; `canonical_wikidata_id`
carries the reviewed administrative identity and is preferred by the media
builder, native-name enrichment, and UI media lookup.

## English display-name differences requiring review

These are stored in the canonical database but do not change prompts or answer
acceptance in this compatibility slice.

| ISO code | Current runtime | Overture common English | Decision |
| --- | --- | --- | --- |
| JP-01 | Hokkaidō | Hokkaido Prefecture | Retain legacy display pending editorial review |

## Rebuild

Run `npm run data:canonical` after rebuilding the legacy topology, or run the
complete `npm run data` command. The canonical stage fails closed unless all
47 ISO crosswalks remain complete and runtime IDs, display names, answers, and
geometry arcs are unchanged.
