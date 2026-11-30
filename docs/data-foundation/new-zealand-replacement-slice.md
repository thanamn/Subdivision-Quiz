# New Zealand replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for New Zealand, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 24 |
| Current canonical regions | 17 |
| Legacy runtime IDs kept (saved progress survives) | 17 |
| New units | 0 |
| Legacy rows retired | 7 |
| Legacy rows removed from the runtime topology | 17 |
| Display-name changes for surviving units | 2 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 3 |
| Overture arcs added to the runtime topology | 57 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-01-10T06:56:30Z` to
`2026-09-01T13:29:43Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| — | — | — | None |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| NZL-5471 | Kermadec Islands | Natural Earth row is a different level or has no counterpart among the 17 current regions. (legacy name: Kermadec Islands) |
| NZL-5472 | Tokelau | Natural Earth row is a different level or has no counterpart among the 17 current regions. (legacy name: Tokelau) |
| NZL-5476 | Three Kings Islands | Natural Earth row is a different level or has no counterpart among the 17 current regions. (legacy name: Three Kings Islands) |
| NZL-5477 | Antipodes Islands | Natural Earth row is a different level or has no counterpart among the 17 current regions. (legacy name: Antipodes Islands) |
| NZL-5478 | Campbell Islands | Natural Earth row is a different level or has no counterpart among the 17 current regions. (legacy name: Campbell Islands) |
| NZL-5479 | Auckland Islands | Natural Earth row is a different level or has no counterpart among the 17 current regions. (legacy name: Auckland Islands) |
| NZL-5480 | Snares Islands | Natural Earth row is a different level or has no counterpart among the 17 current regions. (legacy name: Snares Islands) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| NZL-3397 | Hawkes Bay | Hawke's Bay |
| NZL-3334 | Manawatu Whanganui | Manawatū-Whanganui |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 17 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
