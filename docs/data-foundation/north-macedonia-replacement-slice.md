# North Macedonia replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for North Macedonia, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 84 |
| Current canonical municipalities | 80 |
| Legacy runtime IDs kept (saved progress survives) | 79 |
| New units | 1 |
| Legacy rows retired | 5 |
| Legacy rows removed from the runtime topology | 80 |
| Display-name changes for surviving units | 14 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 85 |
| Overture arcs added to the runtime topology | 235 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2020-04-18T20:13:25Z` to
`2026-10-10T23:21:40Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-mk-810 | MKD-OV-810 | MK-810 | Petrovec |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| MKD-2901 | Skopje | Natural Earth row is a statistical region or otherwise has no counterpart among the 80 current municipalities. (legacy name: Skopje) |
| MKD-2916 | Vraneštica | Natural Earth row is a statistical region or otherwise has no counterpart among the 80 current municipalities. (legacy name: Vraneštica) |
| MKD-2950 | Zajas | Natural Earth row is a statistical region or otherwise has no counterpart among the 80 current municipalities. (legacy name: Zajas) |
| MKD-2953 | Drugovo | Natural Earth row is a statistical region or otherwise has no counterpart among the 80 current municipalities. (legacy name: Drugovo) |
| MKD-2956 | Oslomej | Natural Earth row is a statistical region or otherwise has no counterpart among the 80 current municipalities. (legacy name: Oslomej) |

## Display-name changes

Editorial corrections to surviving units (stale or ambiguous names).

| Runtime ID | Before | After |
| --- | --- | --- |
| MKD-2922 | Caška | Čaška |
| MKD-3005 | Delcevo | Delčevo |
| MKD-2939 | Kocani | Kočani |
| MKD-2904 | Probistip | Probištip |
| MKD-2925 | Cešinovo-Obleševo | Češinovo-Obleševo |
| MKD-2911 | Stip | Štip |
| MKD-2954 | Kicevo | Kičevo |
| MKD-2932 | Konce | Konče |
| MKD-2905 | Radovis | Radoviš |
| MKD-2918 | Zelino | Želino |
| MKD-2919 | Aracinovo | Aračinovo |
| MKD-2926 | Cucer Sandevo | Čučer-Sandevo |
| MKD-2913 | Cair | Čair |
| MKD-2948 | Gjorce Petrov | Gjorče Petrov |

## Geometry decision

Two tiers of the Overture land geometry retained in `data/canonical/geometry/`
are used. The world topology embeds the balanced (1%) tier, re-quantized onto the
shared runtime grid, so islands smaller than one grid cell are dropped there. The
country on its own is drawn from a chunk (`public/data/detail/`) that holds the
detail (2%) tier on a much finer grid. Borders with neighbouring countries in the
world topology still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 80 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
