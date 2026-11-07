# Malta replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Malta, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 68 |
| Current canonical first-level divisions | 68 |
| Legacy runtime IDs kept (saved progress survives) | 68 |
| New units | 0 |
| Legacy rows retired | 0 |
| Legacy rows removed from the runtime topology | 68 |
| Display-name changes for surviving units | 17 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 3 |
| Overture arcs added to the runtime topology | 200 |
| Sub-grid island rings dropped while re-quantizing | 4 |
| Units smaller than a grid cell, kept as marker squares in the world map | 2 |

Overture source timestamps range from
`2025-10-19T19:22:07Z` to
`2026-10-12T13:46:36Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| — | — | — | None |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| — | — | None |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| MLT-5938 | Gzira | Gżira |
| MLT-5987 | Ghajnsielem | Għajnsielem |
| MLT-5975 | Gharb | Għarb |
| MLT-5932 | Gharghur | Għargħur |
| MLT-5976 | Ghasri | Għasri |
| MLT-5967 | Ghaxaq | Għaxaq |
| MLT-5944 | Hamrun | Ħamrun |
| MLT-5981 | Kercem | Kerċem |
| MLT-5925 | Mellieha | Mellieħa |
| MLT-5924 | Mgarr | Mġarr |
| MLT-5965 | Santa Lucija | Santa Luċija |
| MLT-5948 | Siggiewi | Siġġiewi |
| MLT-5978 | Xaghra | Xagħra |
| MLT-5952 | Xghajra | Xgħajra |
| MLT-5956 | Zabbar | Żabbar |
| MLT-5961 | Zejtun | Żejtun |
| MLT-5973 | Zurrieq | Żurrieq |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 68 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
