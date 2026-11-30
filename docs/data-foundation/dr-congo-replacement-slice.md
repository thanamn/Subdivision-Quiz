# DR Congo replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for DR Congo, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 11 |
| Current canonical first-level divisions | 26 |
| Legacy runtime IDs kept (saved progress survives) | 7 |
| New units | 19 |
| Legacy rows retired | 4 |
| Legacy rows removed from the runtime topology | 26 |
| Display-name changes for surviving units | 1 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 40 |
| Overture arcs added to the runtime topology | 75 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2025-12-07T11:14:09Z` to
`2026-10-05T04:40:17Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-cd-bu | COD-OV-BU | CD-BU | Lower Uele |
| sq-subdivision-cd-hk | COD-OV-HK | CD-HK | Haut-Katanga |
| sq-subdivision-cd-hl | COD-OV-HL | CD-HL | Haut-Lomami |
| sq-subdivision-cd-hu | COD-OV-HU | CD-HU | Upper Uele |
| sq-subdivision-cd-it | COD-OV-IT | CD-IT | Ituri |
| sq-subdivision-cd-kc | COD-OV-KC | CD-KC | Central Kasai |
| sq-subdivision-cd-kg | COD-OV-KG | CD-KG | Kwango |
| sq-subdivision-cd-kl | COD-OV-KL | CD-KL | Kwilu |
| sq-subdivision-cd-ks | COD-OV-KS | CD-KS | Kasai |
| sq-subdivision-cd-lo | COD-OV-LO | CD-LO | Lomami |
| sq-subdivision-cd-lu | COD-OV-LU | CD-LU | Lualaba |
| sq-subdivision-cd-mn | COD-OV-MN | CD-MN | Mai-Ndombe |
| sq-subdivision-cd-mo | COD-OV-MO | CD-MO | Mongala |
| sq-subdivision-cd-nu | COD-OV-NU | CD-NU | Nord-Ubangi |
| sq-subdivision-cd-sa | COD-OV-SA | CD-SA | Sankuru |
| sq-subdivision-cd-su | COD-OV-SU | CD-SU | Sud-Ubangi |
| sq-subdivision-cd-ta | COD-OV-TA | CD-TA | Tanganyika |
| sq-subdivision-cd-to | COD-OV-TO | CD-TO | Tshopo |
| sq-subdivision-cd-tu | COD-OV-TU | CD-TU | Tshuapa |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| COD-1559 | Orientale | Natural Earth row is a different level or has no counterpart among the 26 current first-level divisions. (legacy name: Orientale) |
| COD-1871 | Bandundu | Natural Earth row is a different level or has no counterpart among the 26 current first-level divisions. (legacy name: Bandundu) |
| COD-1872 | Kasaï-Occidental | Natural Earth row is a different level or has no counterpart among the 26 current first-level divisions. (legacy name: Kasaï-Occidental) |
| COD-1897 | Katanga | Natural Earth row is a different level or has no counterpart among the 26 current first-level divisions. (legacy name: Katanga) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| COD-1883 | Kongo-Central | Kongo Central |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 26 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
