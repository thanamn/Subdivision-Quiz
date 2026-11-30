# Mauritius replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Mauritius, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 16 |
| Current canonical districts and outer islands | 12 |
| Legacy runtime IDs kept (saved progress survives) | 11 |
| New units | 1 |
| Legacy rows retired | 5 |
| Legacy rows removed from the runtime topology | 12 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 2 |
| Overture arcs added to the runtime topology | 44 |
| Sub-grid island rings dropped while re-quantizing | 17 |
| Units smaller than a grid cell, kept as marker squares in the world map | 2 |

Overture source timestamps range from
`2023-12-12T22:29:13Z` to
`2026-09-17T11:36:31Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-mu-cc | MUS-OV-CC | MU-CC | Saint Brandon |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| MUS-5181 | Beau Bassin-Rose Hill | Natural Earth row is a different level or has no counterpart among the 12 current districts and outer islands. (legacy name: Beau Bassin-Rose Hill) |
| MUS-5183 | Curepipe | Natural Earth row is a different level or has no counterpart among the 12 current districts and outer islands. (legacy name: Curepipe) |
| MUS-5190 | Port Louis | Natural Earth row is a different level or has no counterpart among the 12 current districts and outer islands. (legacy name: Port Louis) |
| MUS-5191 | Quatre Bornes | Natural Earth row is a different level or has no counterpart among the 12 current districts and outer islands. (legacy name: Quatre Bornes) |
| MUS-5196 | Vacoas-Phoenix | Natural Earth row is a different level or has no counterpart among the 12 current districts and outer islands. (legacy name: Vacoas-Phoenix) |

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
closed unless all 12 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
