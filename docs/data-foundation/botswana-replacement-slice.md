# Botswana replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Botswana, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 15 |
| Current canonical first-level divisions | 16 |
| Legacy runtime IDs kept (saved progress survives) | 15 |
| New units | 1 |
| Legacy rows retired | 0 |
| Legacy rows removed from the runtime topology | 16 |
| Display-name changes for surviving units | 1 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 3 |
| Overture arcs added to the runtime topology | 44 |
| Sub-grid island rings dropped while re-quantizing | 2 |
| Units smaller than a grid cell, kept as marker squares in the world map | 1 |

Overture source timestamps range from
`2024-05-10T19:49:46Z` to
`2026-10-05T09:59:21Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-bw-ch | BWA-OV-CH | BW-CH | Chobe District |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| — | — | None |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| BWA-2629 | North West | North-West |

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
