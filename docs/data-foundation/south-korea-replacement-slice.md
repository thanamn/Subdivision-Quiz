# South Korea replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for South Korea, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 17 |
| Current canonical first-level divisions | 16 |
| Legacy runtime IDs kept (saved progress survives) | 15 |
| New units | 1 |
| Legacy rows retired | 2 |
| Legacy rows removed from the runtime topology | 16 |
| Display-name changes for surviving units | 1 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 4 |
| Overture arcs added to the runtime topology | 89 |
| Sub-grid island rings dropped while re-quantizing | 3 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-06-28T10:44:02Z` to
`2026-10-13T11:40:37Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-kr-q138870299 | KOR-OV-Q138870299 | undefined | Jeonnam-Gwangju Special Metropolitan City |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| KOR-2500 | Gwangju | Natural Earth row is a different level or has no counterpart among the 16 current first-level divisions. (legacy name: Gwangju) |
| KOR-2506 | South Jeolla | Natural Earth row is a different level or has no counterpart among the 16 current first-level divisions. (legacy name: South Jeolla) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| KOR-2497 | Séoul | Seoul |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 16 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
