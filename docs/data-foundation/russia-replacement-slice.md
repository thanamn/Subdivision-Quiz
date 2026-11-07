# Russia replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Russia, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 85 |
| Current canonical first-level divisions | 83 |
| Legacy runtime IDs kept (saved progress survives) | 83 |
| New units | 0 |
| Legacy rows retired | 2 |
| Legacy rows removed from the runtime topology | 83 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 75 |
| Overture arcs added to the runtime topology | 378 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-01-21T21:44:01Z` to
`2026-10-13T18:39:52Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| — | — | — | None |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| RUS-283 | Autonomous Republic of Crimea | Natural Earth row is a different level or has no counterpart among the 83 current first-level divisions. (legacy name: Autonomous Republic of Crimea) |
| RUS-5482 | Sevastopol | Natural Earth row is a different level or has no counterpart among the 83 current first-level divisions. (legacy name: Sevastopol) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| — | — | — |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 83 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
