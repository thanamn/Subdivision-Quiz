# Libya replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Libya, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 22 |
| Current canonical first-level divisions | 23 |
| Legacy runtime IDs kept (saved progress survives) | 17 |
| New units | 6 |
| Legacy rows retired | 5 |
| Legacy rows removed from the runtime topology | 23 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 53 |
| Overture arcs added to the runtime topology | 66 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-07-07T09:17:53Z` to
`2026-08-26T16:43:10Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-ly-dr | LBY-OV-DR | LY-DR | Derna |
| sq-subdivision-ly-jg | LBY-OV-JG | LY-JG | Nafusa Mountains |
| sq-subdivision-ly-nl | LBY-OV-NL | LY-NL | Nalut |
| sq-subdivision-ly-su | LBY-OV-SU | LY-SU | Baladiyah Surman |
| sq-subdivision-ly-tb | LBY-OV-TB | LY-TB | Tripoli |
| sq-subdivision-ly-wa | LBY-OV-WA | LY-WA | Al Wahat |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| LBY-2882 | Ghadames | Natural Earth row is a different level or has no counterpart among the 23 current first-level divisions. (legacy name: Ghadames) |
| LBY-2976 | Mizdah | Natural Earth row is a different level or has no counterpart among the 23 current first-level divisions. (legacy name: Mizdah) |
| LBY-2978 | Tripoli District | Natural Earth row is a different level or has no counterpart among the 23 current first-level divisions. (legacy name: Tripoli District) |
| LBY-2983 | Ajdabiya | Natural Earth row is a different level or has no counterpart among the 23 current first-level divisions. (legacy name: Ajdabiya) |
| LBY-2986 | Al Qubbah | Natural Earth row is a different level or has no counterpart among the 23 current first-level divisions. (legacy name: Al Qubbah) |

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
closed unless all 23 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
