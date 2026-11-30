# Nepal replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Nepal, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 14 |
| Current canonical provinces | 7 |
| Legacy runtime IDs kept (saved progress survives) | 0 |
| New units | 7 |
| Legacy rows retired | 14 |
| Legacy rows removed from the runtime topology | 7 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 31 |
| Overture arcs added to the runtime topology | 18 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-09-11T15:43:30Z` to
`2026-10-13T15:28:29Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-np-p1 | NPL-OV-P1 | NP-P1 | Koshi |
| sq-subdivision-np-p2 | NPL-OV-P2 | NP-P2 | Madhesh |
| sq-subdivision-np-p3 | NPL-OV-P3 | NP-P3 | Bagmati |
| sq-subdivision-np-p4 | NPL-OV-P4 | NP-P4 | Gandaki |
| sq-subdivision-np-p5 | NPL-OV-P5 | NP-P5 | Lumbini |
| sq-subdivision-np-p6 | NPL-OV-P6 | NP-P6 | Karnali |
| sq-subdivision-np-p7 | NPL-OV-P7 | NP-P7 | Sudurpashchim |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| NPL-1095 | Gandaki Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Gandaki Zone) |
| NPL-1124 | Bheri Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Bheri Zone) |
| NPL-1125 | Dhaulagiri Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Dhaulagiri Zone) |
| NPL-1126 | Karnali Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Karnali Zone) |
| NPL-1127 | Lumbini Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Lumbini Zone) |
| NPL-1128 | Mahakali Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Mahakali Zone) |
| NPL-1129 | Seti Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Seti Zone) |
| NPL-1130 | Bagmati Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Bagmati Zone) |
| NPL-1131 | Janakpur Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Janakpur Zone) |
| NPL-1132 | Narayani Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Narayani Zone) |
| NPL-1133 | Sagarmatha Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Sagarmatha Zone) |
| NPL-1134 | Bhojpur | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Bhojpur) |
| NPL-1135 | Mechi Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Mechi Zone) |
| NPL-373 | Rapti Zone | Natural Earth 5.1.1 still uses the pre-2015 zone model; Nepal has seven provinces, none of which corresponds to a zone. (legacy name: Rapti Zone) |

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
closed unless all 7 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
