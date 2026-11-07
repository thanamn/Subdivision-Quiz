# Uganda replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Uganda, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 112 |
| Current canonical districts | 146 |
| Legacy runtime IDs kept (saved progress survives) | 110 |
| New units | 36 |
| Legacy rows retired | 2 |
| Legacy rows removed from the runtime topology | 146 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 36 |
| Overture arcs added to the runtime topology | 430 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2022-09-14T12:05:49Z` to
`2026-09-26T10:43:06Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-ug-301bbfad | UGA-OV-301bbfad | undefined | Soroti City |
| sq-subdivision-ug-q1015727 | UGA-OV-Q1015727 | undefined | Mbale City |
| sq-subdivision-ug-q104037541 | UGA-OV-Q104037541 | undefined | Kalaki |
| sq-subdivision-ug-q104698321 | UGA-OV-Q104698321 | undefined | Terego |
| sq-subdivision-ug-q1091595 | UGA-OV-Q1091595 | undefined | Mbarara |
| sq-subdivision-ug-q1318865 | UGA-OV-Q1318865 | undefined | Kiruhura |
| sq-subdivision-ug-q1624192 | UGA-OV-Q1624192 | undefined | Hoima City |
| sq-subdivision-ug-q211970 | UGA-OV-Q211970 | undefined | Entebbe City |
| sq-subdivision-ug-q31886540 | UGA-OV-Q31886540 | undefined | Butebo |
| sq-subdivision-ug-q38249480 | UGA-OV-Q38249480 | undefined | Kakumiro |
| sq-subdivision-ug-q38249484 | UGA-OV-Q38249484 | undefined | Kagadi |
| sq-subdivision-ug-q38249546 | UGA-OV-Q38249546 | undefined | Kyotera |
| sq-subdivision-ug-q38249567 | UGA-OV-Q38249567 | undefined | Pakwach |
| sq-subdivision-ug-q38249597 | UGA-OV-Q38249597 | undefined | Omoro |
| sq-subdivision-ug-q38249602 | UGA-OV-Q38249602 | undefined | Rubanda |
| sq-subdivision-ug-q38249615 | UGA-OV-Q38249615 | undefined | Rukiga |
| sq-subdivision-ug-q38249629 | UGA-OV-Q38249629 | undefined | Bunyangabu |
| sq-subdivision-ug-q44380663 | UGA-OV-Q44380663 | undefined | Namisindwa |
| sq-subdivision-ug-q500107 | UGA-OV-Q500107 | undefined | Fort Portal City |
| sq-subdivision-ug-q500111 | UGA-OV-Q500111 | undefined | Arua City |
| sq-subdivision-ug-q501709 | UGA-OV-Q501709 | undefined | Jinja City |
| sq-subdivision-ug-q581379 | UGA-OV-Q581379 | undefined | Gulu City |
| sq-subdivision-ug-q60766910 | UGA-OV-Q60766910 | undefined | Nabilatuk |
| sq-subdivision-ug-q60769694 | UGA-OV-Q60769694 | undefined | Bugweri |
| sq-subdivision-ug-q60769695 | UGA-OV-Q60769695 | undefined | Kassanda |
| sq-subdivision-ug-q60769698 | UGA-OV-Q60769698 | undefined | Kapelebyong |
| sq-subdivision-ug-q60769699 | UGA-OV-Q60769699 | undefined | Kwania |
| sq-subdivision-ug-q60769700 | UGA-OV-Q60769700 | undefined | Kikuube |
| sq-subdivision-ug-q731039 | UGA-OV-Q731039 | undefined | Mbarara City |
| sq-subdivision-ug-q85774640 | UGA-OV-Q85774640 | undefined | Kitagwenda |
| sq-subdivision-ug-q85798241 | UGA-OV-Q85798241 | undefined | Rwampara |
| sq-subdivision-ug-q956659 | UGA-OV-Q956659 | undefined | Masaka City |
| sq-subdivision-ug-q97160187 | UGA-OV-Q97160187 | undefined | Obongi |
| sq-subdivision-ug-q97487774 | UGA-OV-Q97487774 | undefined | Karenga |
| sq-subdivision-ug-q97487775 | UGA-OV-Q97487775 | undefined | Kazo |
| sq-subdivision-ug-q97487779 | UGA-OV-Q97487779 | undefined | Madi Okollo |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| UGA-3371 | Mbarara | Natural Earth row is a different level or has no counterpart among the 146 current districts. (legacy name: Mbarara) |
| UGA-3374 | Mbarara | Natural Earth row is a different level or has no counterpart among the 146 current districts. (legacy name: Mbarara) |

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
closed unless all 146 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
