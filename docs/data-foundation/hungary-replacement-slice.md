# Hungary replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Hungary, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 43 |
| Current canonical counties and Budapest | 20 |
| Legacy runtime IDs kept (saved progress survives) | 20 |
| New units | 0 |
| Legacy rows retired | 23 |
| Legacy rows removed from the runtime topology | 20 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 1 |
| Overture arcs added to the runtime topology | 55 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-10-01T08:57:48Z` to
`2026-10-13T08:12:35Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| — | — | — | None |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| HUN-4903 | Szombathely | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Szombathely) |
| HUN-4904 | Sopron | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Sopron) |
| HUN-4905 | Győr | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Győr) |
| HUN-4906 | Tatabánya | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Tatabánya) |
| HUN-4907 | Érd | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Érd) |
| HUN-4908 | Székesfehérvár | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Székesfehérvár) |
| HUN-4909 | Veszprém | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Veszprém) |
| HUN-4910 | Zalaegerszeg | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Zalaegerszeg) |
| HUN-4911 | Nagykanizsa | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Nagykanizsa) |
| HUN-4912 | Kaposvár | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Kaposvár) |
| HUN-4913 | Pécs | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Pécs) |
| HUN-4914 | Szekszárd | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Szekszárd) |
| HUN-4915 | Kecskemét | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Kecskemét) |
| HUN-4916 | Szeged | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Szeged) |
| HUN-4917 | Hódmezővásárhely | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Hódmezővásárhely) |
| HUN-4918 | Szolnok | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Szolnok) |
| HUN-4919 | Békéscsaba | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Békéscsaba) |
| HUN-4920 | Eger | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Eger) |
| HUN-4921 | Salgótarján | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Salgótarján) |
| HUN-4922 | Miskolc | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Miskolc) |
| HUN-4923 | Nyíregyháza | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Nyíregyháza) |
| HUN-4924 | Debrecen | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Debrecen) |
| HUN-4925 | Dunaújváros | Natural Earth row is a different level or has no counterpart among the 20 current counties and Budapest. (legacy name: Dunaújváros) |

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
closed unless all 20 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
