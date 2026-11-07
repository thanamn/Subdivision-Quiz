# Chad replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Chad, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 22 |
| Current canonical first-level divisions | 23 |
| Legacy runtime IDs kept (saved progress survives) | 21 |
| New units | 2 |
| Legacy rows retired | 1 |
| Legacy rows removed from the runtime topology | 23 |
| Display-name changes for surviving units | 5 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 47 |
| Overture arcs added to the runtime topology | 66 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2022-08-27T13:33:49Z` to
`2026-10-05T09:58:39Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-td-ee | TCD-OV-EE | TD-EE | East Ennedi |
| sq-subdivision-td-eo | TCD-OV-EO | TD-EO | Ennedi-Ouest |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| TCD-5579 | Ennedi | Natural Earth row is a different level or has no counterpart among the 23 current first-level divisions. (legacy name: Ennedi) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| TCD-1474 | Guera | Guéra |
| TCD-1484 | Logone-Occidental | Logone Occidental |
| TCD-1485 | Logone-Oriental | Logone Oriental |
| TCD-1475 | Ouaddai | Ouaddaï |
| TCD-1487 | Tandjile | Tandjilé |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 23 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
