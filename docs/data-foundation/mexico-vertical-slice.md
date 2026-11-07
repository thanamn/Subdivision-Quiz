# Mexico canonical vertical slice

Generated from the explicitly pinned Overture Divisions release
`2026-08-19.0` and the checked-in Natural Earth runtime data.

## Migration result

| Check | Result |
| --- | ---: |
| Legacy playable federal entities | 32 |
| Canonical records | 32 |
| Project identity crosswalks | 32 |
| Wikidata ID agreements | 32 |
| Reviewed Wikidata corrections | 0 |
| Project-stable IDs attached | 32 |
| Overture geometry references retained | 37 |
| Pending Overture-only name candidates | 68 |
| Applied editorial name decisions | 4 |

The slice is runtime-equivalent by construction:

- Runtime ID changes: 0.
- Display-name changes: 0.
- Accepted normalized answers added: None.
- Accepted normalized answers removed: None.
- Topology arc hash before: `07c2078976f556f430515574634808e47c71e4b54efcaded15eba0b4ca7260d5`.
- Topology arc hash after: `07c2078976f556f430515574634808e47c71e4b54efcaded15eba0b4ca7260d5`.

Legacy runtime IDs remain in place so existing localStorage progress survives.
Each migrated feature also carries a project-owned canonical ID, its Overture
GERS cross-reference, the pinned release, and compact typed answer candidates.
The matcher uses those typed candidates for migrated jurisdictions and the
legacy alias fallback everywhere else.

## Geometry decision

The 37 Overture land, territorial, or
combined geometry variants are retained as source references and fingerprints
in the canonical records. They are **not** used for the production map yet.
Natural Earth arcs remain byte-equivalent until geometry variants, topology
simplification, islands, and political policy receive a separate visual review.

Overture source timestamps for the matched records range from
`2025-06-09T08:57:53Z` to
`2026-07-23T01:51:00Z`.

## Project identity crosswalks

| Project ID | Legacy code | Current upstream code | Match evidence |
| --- | --- | --- | --- |
| sq-subdivision-mx-cmx | MX-DIF | MX-CMX | wikidata |

Mexico City is deliberately resolved through shared Wikidata identity and the Natural Earth ADM1 cross-reference. The project ID remains `sq-subdivision-mx-cmx`; neither the retired `MX-DIF` code nor Overture's current `MX-CMX` code is the primary identity.

## Reviewed Wikidata conflicts

| Current ISO code | Legacy Wikidata | Canonical Wikidata | Editorial decision |
| --- | --- | --- | --- |
| — | — | — | None |

## Mexico City name and code policy

The editorial overlay accepts `CDMX` as a genuine, widely used abbreviation. It explicitly rejects `MX-CMX`, `CMX`, and `DF` as quiz answers because they are ISO, administrative, or postal codes. These codes remain represented separately from names. `Ciudad de México`, `Distrito Federal`, `Mexico City`, and `Mexico D.F.` retain their existing runtime behavior.

## English display-name differences requiring review

These values are stored in the canonical database but do not change prompts or
answer acceptance in this compatibility slice.

| Legacy code | Current runtime | Overture common English | Decision |
| --- | --- | --- | --- |
| — | — | — | No differences |

## Rebuild

Run `npm run data:canonical` after rebuilding the legacy topology, or run the
complete `npm run data` command. The canonical stage fails closed unless all
32 project identities resolve once and runtime IDs,
display names, answers, and geometry arcs are unchanged.
