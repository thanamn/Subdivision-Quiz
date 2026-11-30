# Ivory Coast replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Ivory Coast, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 19 |
| Current canonical first-level divisions | 14 |
| Legacy runtime IDs kept (saved progress survives) | 8 |
| New units | 6 |
| Legacy rows retired | 11 |
| Legacy rows removed from the runtime topology | 14 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 20 |
| Overture arcs added to the runtime topology | 39 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2024-11-20T10:58:48Z` to
`2026-10-07T17:53:57Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-ci-ab | CIV-OV-AB | CI-AB | Abidjan |
| sq-subdivision-ci-gd | CIV-OV-GD | CI-GD | Gôh-Djiboua District |
| sq-subdivision-ci-mg | CIV-OV-MG | CI-MG | Montagnes District |
| sq-subdivision-ci-sm | CIV-OV-SM | CI-SM | Sassandra-Marahoué District |
| sq-subdivision-ci-wr | CIV-OV-WR | CI-WR | Woroba District |
| sq-subdivision-ci-ym | CIV-OV-YM | CI-YM | Autonome de Yamoussoukro District |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| CIV-3440 | Bafing | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Bafing) |
| CIV-3441 | Dix-Huit Montagnes | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Dix-Huit Montagnes) |
| CIV-3443 | Worodougou | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Worodougou) |
| CIV-3444 | Marahoué | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Marahoué) |
| CIV-3445 | Fromager | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Fromager) |
| CIV-3446 | Haut-Sassandra | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Haut-Sassandra) |
| CIV-3447 | Sud-Bandama | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Sud-Bandama) |
| CIV-3451 | Agnéby | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Agnéby) |
| CIV-3452 | N'zi-Comoé | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: N'zi-Comoé) |
| CIV-3459 | Moyen-Cavally | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Moyen-Cavally) |
| CIV-3462 | Sud-Comoé | Natural Earth row is a different level or has no counterpart among the 14 current first-level divisions. (legacy name: Sud-Comoé) |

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
closed unless all 14 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
