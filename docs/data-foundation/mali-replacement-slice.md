# Mali replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Mali, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 9 |
| Current canonical first-level divisions | 20 |
| Legacy runtime IDs kept (saved progress survives) | 9 |
| New units | 11 |
| Legacy rows retired | 0 |
| Legacy rows removed from the runtime topology | 20 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 28 |
| Overture arcs added to the runtime topology | 55 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2023-08-12T16:47:59Z` to
`2026-10-13T14:42:22Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-ml-10 | MLI-OV-10 | ML-10 | Taoudénit Region |
| sq-subdivision-ml-11 | MLI-OV-11 | ML-11 | Nioro Region |
| sq-subdivision-ml-12 | MLI-OV-12 | ML-12 | Kita Region |
| sq-subdivision-ml-13 | MLI-OV-13 | ML-13 | Dioïla Region |
| sq-subdivision-ml-14 | MLI-OV-14 | ML-14 | Nara Region |
| sq-subdivision-ml-15 | MLI-OV-15 | ML-15 | Bougouni Region |
| sq-subdivision-ml-16 | MLI-OV-16 | ML-16 | Koutiala Region |
| sq-subdivision-ml-17 | MLI-OV-17 | ML-17 | San Region |
| sq-subdivision-ml-18 | MLI-OV-18 | ML-18 | Douentza Region |
| sq-subdivision-ml-19 | MLI-OV-19 | ML-19 | Bandiagara Region |
| sq-subdivision-ml-9 | MLI-OV-9 | ML-9 | Ménaka |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| — | — | None |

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
