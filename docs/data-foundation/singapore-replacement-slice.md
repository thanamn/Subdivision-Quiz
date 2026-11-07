# Singapore replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Singapore, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 5 |
| Current canonical first-level divisions | 5 |
| Legacy runtime IDs kept (saved progress survives) | 0 |
| New units | 5 |
| Legacy rows retired | 5 |
| Legacy rows removed from the runtime topology | 5 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 10 |
| Overture arcs added to the runtime topology | 21 |
| Sub-grid island rings dropped while re-quantizing | 7 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-09-11T06:33:20Z` to
`2026-10-12T09:50:36Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-sg-q2091255 | SGP-OV-Q2091255 | undefined | West Region |
| sq-subdivision-sg-q2091495 | SGP-OV-Q2091495 | undefined | North-east Region |
| sq-subdivision-sg-q2091502 | SGP-OV-Q2091502 | undefined | East Region |
| sq-subdivision-sg-q2091778 | SGP-OV-Q2091778 | undefined | Central Region |
| sq-subdivision-sg-q2228755 | SGP-OV-Q2228755 | undefined | North Region |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| SGP-4871 | Central Singapore Community Development Council | Natural Earth row is a different level or has no counterpart among the 5 current first-level divisions. (legacy name: Central Singapore Community Development Council) |
| SGP-4872 | South West Community Development Council | Natural Earth row is a different level or has no counterpart among the 5 current first-level divisions. (legacy name: South West Community Development Council) |
| SGP-4873 | North West | Natural Earth row is a different level or has no counterpart among the 5 current first-level divisions. (legacy name: North West) |
| SGP-4874 | North East Community Development Council | Natural Earth row is a different level or has no counterpart among the 5 current first-level divisions. (legacy name: North East Community Development Council) |
| SGP-4875 | South East Community Development Council | Natural Earth row is a different level or has no counterpart among the 5 current first-level divisions. (legacy name: South East Community Development Council) |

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
closed unless all 5 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
