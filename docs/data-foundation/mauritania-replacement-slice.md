# Mauritania replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Mauritania, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 13 |
| Current canonical first-level divisions | 15 |
| Legacy runtime IDs kept (saved progress survives) | 12 |
| New units | 3 |
| Legacy rows retired | 1 |
| Legacy rows removed from the runtime topology | 15 |
| Display-name changes for surviving units | 1 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 27 |
| Overture arcs added to the runtime topology | 41 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2025-02-17T07:47:32Z` to
`2026-09-21T05:18:21Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-mr-13 | MRT-OV-13 | MR-13 | Nouakchott-Ouest Region |
| sq-subdivision-mr-14 | MRT-OV-14 | MR-14 | Nouakchott-Nord Region |
| sq-subdivision-mr-15 | MRT-OV-15 | MR-15 | Nouakchott-Sud Region |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| MRT-2787 | Nouakchott | Natural Earth row is a different level or has no counterpart among the 15 current first-level divisions. (legacy name: Nouakchott) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| MRT-2785 | Dakhlet Nouâdhibou | Dakhlet Nouadhibou |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 15 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
