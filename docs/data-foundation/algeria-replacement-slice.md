# Algeria replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Algeria, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 48 |
| Current canonical first-level divisions | 69 |
| Legacy runtime IDs kept (saved progress survives) | 48 |
| New units | 21 |
| Legacy rows retired | 0 |
| Legacy rows removed from the runtime topology | 69 |
| Display-name changes for surviving units | 6 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 159 |
| Overture arcs added to the runtime topology | 203 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-04-01T21:50:04Z` to
`2026-10-11T15:54:20Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-dz-49 | DZA-OV-49 | DZ-49 | Timimoun Province |
| sq-subdivision-dz-50 | DZA-OV-50 | DZ-50 | Bordj Badji Mokhtar |
| sq-subdivision-dz-51 | DZA-OV-51 | DZ-51 | Ouled Djellal |
| sq-subdivision-dz-52 | DZA-OV-52 | DZ-52 | Beni Abbes |
| sq-subdivision-dz-53 | DZA-OV-53 | DZ-53 | In Salah |
| sq-subdivision-dz-54 | DZA-OV-54 | DZ-54 | In Guezzam |
| sq-subdivision-dz-55 | DZA-OV-55 | DZ-55 | Touggourt |
| sq-subdivision-dz-56 | DZA-OV-56 | DZ-56 | Djanet |
| sq-subdivision-dz-57 | DZA-OV-57 | DZ-57 | El M'Ghair |
| sq-subdivision-dz-58 | DZA-OV-58 | DZ-58 | El Menia |
| sq-subdivision-dz-59 | DZA-OV-59 | DZ-59 | Aflou |
| sq-subdivision-dz-60 | DZA-OV-60 | DZ-60 | Barika |
| sq-subdivision-dz-61 | DZA-OV-61 | DZ-61 | El Kantara |
| sq-subdivision-dz-62 | DZA-OV-62 | DZ-62 | Bir El Ater |
| sq-subdivision-dz-64 | DZA-OV-64 | DZ-64 | Ksar Chellala |
| sq-subdivision-dz-65 | DZA-OV-65 | DZ-65 | Aïn Oussara |
| sq-subdivision-dz-66 | DZA-OV-66 | DZ-66 | Messaad |
| sq-subdivision-dz-67 | DZA-OV-67 | DZ-67 | Ksar El Boukhari Province |
| sq-subdivision-dz-68 | DZA-OV-68 | DZ-68 | Bou Saâda Province |
| sq-subdivision-dz-69 | DZA-OV-69 | DZ-69 | El Abiodh Sidi Cheikh Province |
| sq-subdivision-dz-q139936248 | DZA-OV-Q139936248 | undefined | El Aricha Province |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| — | — | None |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| DZA-2148 | Bechar | Béchar |
| DZA-2197 | Tizi-ouzou | Tizi Ouzou |
| DZA-2146 | Sidi-Bel-Abbes | Sidi Bel Abbès |
| DZA-2214 | Msila | M'Sila |
| DZA-2145 | Orán | Oran |
| DZA-2222 | Souk-Ahras | Souk Ahras |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 69 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
