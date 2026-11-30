# Administrative Data Freshness Audit

Checked on June 20, 2026.

This project uses Natural Earth Admin-1 version 5.1.1 as its base source. Some
countries have changed their first-level administrative divisions faster than
Natural Earth has updated them.

## Updated In App

- Vietnam: the 2025 reorganization reduced the country from 63 provincial-level
  units to 34. The app now merges the Natural Earth source geometries into the
  current 28 provinces and 6 centrally governed cities at load time.

- Indonesia (2026-11-08): replaced by the canonical replacement slice. The 38
  current provinces use Overture identity, names and balanced land geometry;
  the 33 provinces that already existed keep their legacy runtime IDs. See
  `docs/data-foundation/indonesia-replacement-slice.md`.

- Kazakhstan (2026-11-08): replaced by a replacement slice. The 20 current units
  (17 regions plus Astana, Almaty and Shymkent) use Overture geometry with
  Wikidata names. Astana replaces the stale Nur-Sultan display name, and the
  two Almaty units are now told apart. See
  `docs/data-foundation/kazakhstan-replacement-slice.md`.
- Nepal (2026-11-08): replaced by a replacement slice. The 7 provinces replace
  the 14 pre-2015 zone and district rows. Saved Nepal progress cannot carry
  over because no zone corresponds to a province. See
  `docs/data-foundation/nepal-replacement-slice.md`.
- Myanmar (2026-11-08): the Naypyidaw Union Territory was missing; the 15
  first-level units now come from a replacement slice and the 14 existing units
  keep their runtime IDs. See
  `docs/data-foundation/myanmar-replacement-slice.md`.

- Latvia, Norway, the Philippines and North Macedonia (2026-11-08): replaced by
  replacement slices built from Overture release `2026-10-21.0`. Latvia now has
  its 42 post-reform municipalities and state cities, Norway its 15 counties in
  force since 2024, the Philippines its 82 provinces (with the split
  Maguindanao) plus Metro Manila, and North Macedonia its 80 municipalities.
  Indonesia, Kazakhstan, Nepal and Myanmar were rebuilt from the same release.
  See `docs/data-foundation/*-replacement-slice.md`.

## Known Gaps Needing New Boundary Sources

None of the countries first audited here remain stale. Countries that mix
administrative levels in one list (for example Slovenia, Hungary and Uganda)
are tracked in `docs/data-foundation/playable-list-audit.md`.

## Sources Used For Audit

- Vietnam Resolution 202/2025/QH15:
  https://english.luatvietnam.vn/co-cau-to-chuc/resolution-202-2025-qh15-reorganization-of-provincial-level-administrative-divisions-402728-d1.html
- Vietnam Law Magazine summary:
  https://vietnamlawmagazine.vn/vietnam-now-has-34-provincial-level-administrative-units-74434.html
- Indonesia 38 provinces:
  https://en.antaranews.com/news/264759/southwest-papua-officially-becomes-indonesias-38th-province
- Kazakhstan 2022 regions:
  https://qazinform.com/news/strong-regions-strong-country-how-three-new-regions-in-kazakhstan-emerge_a4017987
- Nepal 7 provinces:
  https://en.wikipedia.org/wiki/Provinces_of_Nepal
- Philippines 82 provinces:
  https://psa.gov.ph/statistics/ppa/node/1684062410
