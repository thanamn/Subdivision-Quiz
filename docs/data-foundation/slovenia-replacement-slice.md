# Slovenia replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Slovenia, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 193 |
| Current canonical municipalities | 212 |
| Legacy runtime IDs kept (saved progress survives) | 192 |
| New units | 20 |
| Legacy rows retired | 1 |
| Legacy rows removed from the runtime topology | 212 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 27 |
| Overture arcs added to the runtime topology | 636 |
| Sub-grid island rings dropped while re-quantizing | 4 |
| Units smaller than a grid cell, kept as marker squares in the world map | 3 |

Overture source timestamps range from
`2019-08-01T07:44:03Z` to
`2026-10-11T10:31:14Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-si-010 | SVN-OV-010 | SI-010 | Tišina |
| sq-subdivision-si-088 | SVN-OV-088 | SI-088 | Osilnica |
| sq-subdivision-si-196 | SVN-OV-196 | SI-196 | Cirkulane |
| sq-subdivision-si-197 | SVN-OV-197 | SI-197 | Kostanjevica na Krki |
| sq-subdivision-si-198 | SVN-OV-198 | SI-198 | Makole |
| sq-subdivision-si-199 | SVN-OV-199 | SI-199 | Mokronog-Trebelno |
| sq-subdivision-si-200 | SVN-OV-200 | SI-200 | Poljčane |
| sq-subdivision-si-201 | SVN-OV-201 | SI-201 | Renče-Vogrsko |
| sq-subdivision-si-202 | SVN-OV-202 | SI-202 | Središče ob Dravi |
| sq-subdivision-si-203 | SVN-OV-203 | SI-203 | Straža |
| sq-subdivision-si-204 | SVN-OV-204 | SI-204 | Sveta Trojica v Slovenskih goricah |
| sq-subdivision-si-205 | SVN-OV-205 | SI-205 | Sveti Tomaž |
| sq-subdivision-si-206 | SVN-OV-206 | SI-206 | Šmarješke Toplice |
| sq-subdivision-si-207 | SVN-OV-207 | SI-207 | Gorje |
| sq-subdivision-si-208 | SVN-OV-208 | SI-208 | Log-Dragomer |
| sq-subdivision-si-209 | SVN-OV-209 | SI-209 | Rečica ob Savinji |
| sq-subdivision-si-210 | SVN-OV-210 | SI-210 | Sveti Jurij v Slovenskih goricah |
| sq-subdivision-si-211 | SVN-OV-211 | SI-211 | Šentrupert |
| sq-subdivision-si-212 | SVN-OV-212 | SI-212 | Mirna |
| sq-subdivision-si-213 | SVN-OV-213 | SI-213 | Ankaran / Ancarano |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| SVN-939 | Krsko | Natural Earth row is a different level or has no counterpart among the 212 current municipalities. (legacy name: Krsko) |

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
closed unless all 212 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
