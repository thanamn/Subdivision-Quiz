# Norway replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Norway, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 21 |
| Current canonical counties | 15 |
| Legacy runtime IDs kept (saved progress survives) | 11 |
| New units | 4 |
| Legacy rows retired | 10 |
| Legacy rows removed from the runtime topology | 15 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 4 |
| Overture arcs added to the runtime topology | 153 |
| Sub-grid island rings dropped while re-quantizing | 2 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2025-12-02T09:26:38Z` to
`2026-09-29T06:39:30Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-no-34 | NOR-OV-34 | NO-34 | Innlandet |
| sq-subdivision-no-42 | NOR-OV-42 | NO-42 | Agder |
| sq-subdivision-no-46 | NOR-OV-46 | NO-46 | Vestland |
| sq-subdivision-no-50 | NOR-OV-50 | NO-50 | Trøndelag |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| BVT+00? | Bouvet Island | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Bouvet Island) |
| NOR-901 | Svalbard | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Svalbard) |
| NOR-911 | Sør-Trøndelag | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Sør-Trøndelag) |
| NOR-912 | Aust-Agder | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Aust-Agder) |
| NOR-913 | Hörðaland | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Hörðaland) |
| NOR-915 | Sogn og Fjordane | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Sogn og Fjordane) |
| NOR-916 | Vest-Agder | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Vest-Agder) |
| NOR-919 | Hedmark | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Hedmark) |
| NOR-920 | Oppland | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Oppland) |
| NOR-925 | Nord-Trøndelag | Natural Earth row is a county merged in 2018 or 2020 and not restored; the current 15 counties replace it. (legacy name: Nord-Trøndelag) |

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
closed unless all 15 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
