# Indonesia replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Indonesia, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 33 |
| Current canonical provinces | 38 |
| Legacy runtime IDs kept (saved progress survives) | 33 |
| New units | 5 |
| Legacy rows retired | 0 |
| Legacy rows removed from the runtime topology | 38 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 12 |
| Overture arcs added to the runtime topology | 197 |
| Sub-grid island rings dropped while re-quantizing | 0 |

Overture source timestamps range from
`2026-05-17T06:38:57Z` to
`2026-10-07T10:04:03Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| sq-subdivision-id-ku | IDN-OV-KU | ID-KU | North Kalimantan |
| sq-subdivision-id-pd | IDN-OV-PD | ID-PD | Southwest Papua |
| sq-subdivision-id-pe | IDN-OV-PE | ID-PE | Highland Papua |
| sq-subdivision-id-ps | IDN-OV-PS | ID-PS | South Papua |
| sq-subdivision-id-pt | IDN-OV-PT | ID-PT | Central Papua |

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

The runtime uses the balanced (1%) Overture land geometry retained in
`data/canonical/geometry/`. It is re-quantized onto the runtime grid, so
islands smaller than one grid cell are dropped. Borders with neighbouring
countries still come from Natural Earth and will not line up exactly.

## Rebuild

Run `npm run data:canonical` or the full `npm run data`. The stage fails
closed unless all 38 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
