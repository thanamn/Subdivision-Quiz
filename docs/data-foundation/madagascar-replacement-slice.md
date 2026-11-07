# Madagascar replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Madagascar, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 22 |
| Current canonical first-level divisions | 24 |
| Legacy runtime IDs kept (saved progress survives) | 21 |
| New units | 3 |
| Legacy rows retired | 1 |
| Legacy rows removed from the runtime topology | 24 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 13 |
| Overture arcs added to the runtime topology | 79 |
| Sub-grid island rings dropped while re-quantizing | 7 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2025-07-07T07:24:32Z` to
`2026-10-13T15:02:09Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-mg-q107377358 | MDG-OV-Q107377358 | undefined | Vatovavy |
| sq-subdivision-mg-q109313604 | MDG-OV-Q109313604 | undefined | Fitovinany |
| sq-subdivision-mg-q126684680 | MDG-OV-Q126684680 | undefined | Ambatosoa |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| MDG-5882 | Vatovavy-Fitovinany | Natural Earth row is a different level or has no counterpart among the 24 current first-level divisions. (legacy name: Vatovavy-Fitovinany) |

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
closed unless all 24 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
