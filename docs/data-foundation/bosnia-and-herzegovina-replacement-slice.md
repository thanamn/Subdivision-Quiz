# Bosnia and Herzegovina replacement slice

Generated from the explicitly pinned Overture Divisions release
`2026-10-21.0` using retained snapshots only (no network access):
identity, names and geometry from the retained Overture extract and geometry snapshot.

Natural Earth 5.1.1 is out of date for Bosnia and Herzegovina, so unlike the
Japan and Mexico slices this one **replaces** the legacy geometry instead of
keeping it.

## Result

| Check | Result |
| --- | ---: |
| Legacy Natural Earth rows | 18 |
| Current canonical entities | 3 |
| Legacy runtime IDs kept (saved progress survives) | 3 |
| New units | 0 |
| Legacy rows retired | 15 |
| Legacy rows removed from the runtime topology | 3 |
| Display-name changes for surviving units | 0 |
| Previously accepted answers lost (excluding retired rows) | 0 |
| Newly accepted answers | 4 |
| Overture arcs added to the runtime topology | 18 |
| Sub-grid island rings dropped while re-quantizing | 0 |
| Units smaller than a grid cell, kept as marker squares in the world map | 0 |

Overture source timestamps range from
`2026-08-23T17:14:02Z` to
`2026-09-20T17:04:25Z`.

## New units

| Project ID | Runtime ID | ISO 3166-2 | Display name |
| --- | --- | --- | --- |
| — | — | — | None |

## Retired legacy rows

| Legacy row | Display name | Reason |
| --- | --- | --- |
| BIH-2224 | Livno | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Livno) |
| BIH-2225 | Una-Sana Canton | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Una-Sana Canton) |
| BIH-2226 | Central Bosnia Canton | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Central Bosnia Canton) |
| BIH-2227 | West Herzegovina Canton | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: West Herzegovina Canton) |
| BIH-2228 | Herzegovina-Neretva Canton | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Herzegovina-Neretva Canton) |
| BIH-2887 | Tuzla Canton | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Tuzla Canton) |
| BIH-2890 | Sarajevo Canton | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Sarajevo Canton) |
| BIH-2891 | Bosnian Podrinje Canton | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Bosnian Podrinje Canton) |
| BIH-4801 | Doboj | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Doboj) |
| BIH-4802 | Banja Luka | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Banja Luka) |
| BIH-4804 | Bijeljina | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Bijeljina) |
| BIH-4805 | Vlasenica | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Vlasenica) |
| BIH-4806 | Sarajevo-Romanija | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Sarajevo-Romanija) |
| BIH-4807 | Foča | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Foča) |
| BIH-4808 | Trebinje | Natural Earth row is a different level or has no counterpart among the 3 current entities. (legacy name: Trebinje) |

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
closed unless all 3 project identities resolve once, every
legacy row is matched or explicitly retired, and no previously accepted answer
disappears.
