# China replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for China, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 32 |
| Current canonical first-level divisions | 31 |
| Legacy runtime IDs kept (saved progress survives) | 31 |
| New units | 0 |
| Legacy rows retired | 1 |
| Legacy rows removed from the runtime topology | 31 |
| Display-name changes for surviving units | 24 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 4 |
| Overture arcs added to the runtime topology | 137 |
| Sub-grid island rings dropped while re-quantizing | 1 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-05-22T12:38:14Z` to
`2026-10-13T15:28:29Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| — | — | — | None |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| PFA+00? | Paracel Islands | Natural Earth row is a different level or has no counterpart among the 31 current first-level divisions. (legacy name: Paracel Islands) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| CHN-1179 | Ānhuī | Anhui |
| CHN-1155 | Běijīng | Beijing |
| CHN-1154 | Chóngqìng | Chongqing |
| CHN-1178 | Fújiàn | Fujian |
| CHN-1180 | Guǎngdōng | Guangdong |
| CHN-1150 | Gānsù | Gansu |
| CHN-1153 | Gùizhōu | Guizhou |
| CHN-1812 | Hénán | Henan |
| CHN-1807 | Húběi | Hubei |
| CHN-1811 | Héběi | Hebei |
| CHN-1775 | Hǎinán | Hainan |
| CHN-1839 | Hēilóngjiāng | Heilongjiang |
| CHN-1808 | Húnán | Hunan |
| CHN-1828 | Jílín | Jilin |
| CHN-1818 | Jiāngsū | Jiangsu |
| CHN-1817 | Jiāngxī | Jiangxi |
| CHN-1813 | Liáoníng | Liaoning |
| CHN-1809 | Sìchuān | Sichuan |
| CHN-1814 | Shāndōng | Shandong |
| CHN-1819 | Shànghǎi | Shanghai |
| CHN-1805 | Shānxī | Shanxi |
| CHN-1816 | Tiānjīn | Tianjin |
| CHN-1810 | Yúnnán | Yunnan |
| CHN-1820 | Zhèjiāng | Zhejiang |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 31 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
