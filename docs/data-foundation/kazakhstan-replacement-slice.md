# Kazakhstan replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Kazakhstan, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 16 |
| Current canonical regions and cities | 20 |
| Legacy runtime IDs kept (saved progress survives) | 16 |
| New units | 4 |
| Legacy rows retired | 0 |
| Legacy rows removed from the runtime topology | 20 |
| Display-name changes for surviving units | 3 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 29 |
| Overture arcs added to the runtime topology | 52 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-01-27T12:38:07Z` to
`2026-10-13T08:43:15Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-kz-10 | KAZ-OV-10 | KZ-10 | Abai |
| sq-subdivision-kz-33 | KAZ-OV-33 | KZ-33 | Zhetisu |
| sq-subdivision-kz-62 | KAZ-OV-62 | KZ-62 | Ulytau |
| sq-subdivision-kz-79 | KAZ-OV-79 | KZ-79 | Shymkent |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| — | — | None |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| KAZ-3207 | Almaty | Almaty Region |
| KAZ-4830 | Nur-Sultan | Astana |
| KAZ-4829 | Almaty | Almaty City |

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
