# Administrative systems catalog

**Status:** pilot, started 2026-12-05; second batch added 2026-12-08; third batch added 2026-12-09.
**Decision:** the app is moving to a catalog-driven multi-level model. The
official first level stays the default; other reviewed levels are opt-in.
**Data:** `data/canonical/systems/catalog.json`
**Schema:** `data/canonical/schema/administrative-systems.schema.json`
**Test:** `tests/unit/data/administrativeSystems.test.ts`

This is the inventory that has to exist before the app can offer more than one
level per country. It is not runtime data, and none of the catalogued levels are
playable yet.

---

## 1. What the catalog records

One country can have more than one **system**. A system is a set of levels that
apply to a territory and share a government tradition. Examples:

- the United Kingdom has one system for the four constituent countries and a
  separate local-government system for England, Scotland, Wales, and Northern
  Ireland;
- Bosnia and Herzegovina has a state system, a Federation system with cantons,
  a Republika Srpska system without cantons, and the Brčko District;
- France has the shared national hierarchy and a separate overseas
  departments-and-regions system.

Each system has **levels**. A level records:

- local and English labels, unit type, and depth (`rank`);
- official status: `official`, `de facto`, `statistical`, `electoral`,
  `judicial`, `ceremonial`, `traditional`, or `historical`;
- how it relates to its parents: `contains`, `overlaps`, or `parallel`;
- expected count, how that count was obtained, and the date it was true;
- coverage: complete, partial, varies, or unknown;
- geometry availability, names, and flags as separate facts;
- review status: `catalogued`, `verified`, or `playable`;
- the source revisions behind every claim.

The key separation is:

> **catalogued** means we have recorded that the level exists.
> **verified** means a second, authoritative source agrees.
> **playable** means the app has reviewed names, geometry, and counts.

A level can be catalogued with no geometry. It can be catalogued with an unknown
count. It must not be promoted to playable until those gaps are resolved.

## 2. Truth rules

These are the rules the catalog is built on.

1. **Pin the source.** Every Wikipedia citation uses a revision id, timestamp,
   and permanent `oldid` URL. A moving page is not a source.
2. **Wikipedia is a starting point, not the final authority.** A level marked
   `wikipedia-only` has not earned `verified`. The next pass must cross-check
   national statistical offices, laws, or official registers.
3. **Never force a tree.** Cantons overlap communes; official cities overlap
   municipalities; autonomous district councils overlap districts; overseas
   regions and departments are coextensive. The model records the relationship
   instead of inventing a parent.
4. **Do not infer a national count.** A count from one state, one entity, or one
   dataset is not a national count. If the source does not state it, the count
   is null with `countStatus: "varies"` or `"unknown"`.
5. **Separate the level from the data.** A level can exist while its geometry is
   unavailable. A dataset can have rows that do not match the official list.
   Record both facts.
6. **Do not call a coat of arms a flag.** Flags and emblems are separate; most
   sub-national levels have neither an official flag nor a licensed asset.
7. **Respect perspectives.** Disputed areas keep the existing perspective
   policy. The catalog records the source and perspective rather than presenting
   one view as neutral.

## 3. Cross-checking official counts

Official sources are recorded with `type: "official"` and a stable URL. A level
is promoted from `wikipedia-only` to `cross-checked` only when an official or
dataset source confirms the count or structure. The shared validator enforces
that rule: a `cross-checked` level without an official source is an error.

The first official pass covers the default first level and the most contentious
second levels. It has already corrected several catalog entries:

- **India districts:** 790 in the Local Government Directory on 2026-12-08, not
  the earlier 802 snapshot.
- **UK local-authority districts:** 296 in England as of April 2025; the UK-wide
  total is 361. The earlier 294 figure was stale.
- **Germany districts:** 400 current (294 rural + 106 independent cities); 401
  was the pre-July-2021 count before Eisenach merged.
- **Japan municipalities:** 1,718 narrow municipalities, or 1,741 municipal-level
  units when Tokyo's 23 special wards are included. The catalog uses the wider
  definition and says so.
- **Bosnia and Herzegovina:** the first level is two entities plus Brčko
  District; Brčko is a condominium/local self-government unit, not a third
  entity.
- **Italy:** 20 regions confirmed by ISTAT; the second level is 107
  supra-municipal units, not 110. The earlier 110 breakdown needs reconciliation
  with ISTAT's current figure.
- **Philippines:** 18 regions, 82 provinces, 149 cities, and 1,493 municipalities
  confirmed by the PSA PSGC (30 September 2026). The city split is 33 highly
  urbanized cities and 116 other cities.
- **Chile:** 16 regions, 56 provinces, and 346 communes confirmed by the
  Biblioteca del Congreso Nacional.
- **Tanzania:** 31 regions confirmed (26 mainland + 5 Zanzibar); the 184-district
  figure remains unverified because the NBS report does not print a national
  total.
- **Tuvalu:** eight Falekaupule/Kaupule confirmed by the Falekaupule Act 1997;
  the eight council areas cover nine named islands, with Niulakita administered
  as part of Niutao.
- **Russia:** the official Russian government portal lists 89 federal subjects,
  including Crimea, Sevastopol, and the four 2022 annexed units. The catalog uses
  the 83-unit de jure perspective; the two figures are different framings, not a
  data error.
- **Mexico:** INEGI's headline is 2,478 municipality-level units including
  Mexico City's 16 boroughs; 2,478 - 16 = 2,462 municipalities in the 31 states,
  which is the catalog's municipality count.
- **Canada:** Statistics Canada counts 5,161 census subdivisions, the general
  term for municipalities and municipal equivalents. The catalog records that
  as a separate statistical level; "about 3,700" is only an estimate of
  incorporated municipal governments.
- **Australia:** nine internal states/territories are confirmed, but the ABS
  ASGS ninth code is "Other Territories", not Jervis Bay alone. The ABS LGA
  count is 567 including unincorporated areas and non-spatial codes; Overture's
  599 is a different dataset.
- **Nigeria, Indonesia, Singapore:** 37 states/FCT, 38 provinces, and 5 planning
  regions/55 planning areas were confirmed by NBS, Kemendagri, and OneMap
  respectively.

The remaining levels stay `wikipedia-only` until they get the same treatment.
Current coverage: **39 of 111 levels cross-checked**; the other 72 still need an
official source. The catalog now cites 111 sources in total, including 28
official government sources.

## 4. What the catalog covers

Nineteen countries have been catalogued so far. The first five stress the
model's structural failure modes; the second adds federal, regional, island, and
microstate cases; the third adds large federations, a city-state, and a
disputed-territory perspective.

| Country | Systems | Levels | Why it is in the catalog |
| --- | ---: | ---: | --- |
| France | 2 | 9 | Overlapping cantons, municipal arrondissements, overseas coextensive regions/departments |
| United Kingdom | 5 | 15 | No unified local-government layer; four nations; asymmetric parishes/communities |
| Bosnia and Herzegovina | 4 | 8 | Two entities plus a condominium; cantons only in one entity; overlapping official cities |
| India | 1 | 8 | Deep hierarchy; rural and urban systems in parallel; transitional district count |
| Japan | 1 | 5 | Subprefectures only in some prefectures; historical districts; special wards and city wards |
| Germany | 1 | 6 | City-states; government districts only in four states; municipal associations |
| Spain | 1 | 6 | Jurisdictional rather than strict hierarchy; uniprovincial communities; island councils; comarcas |
| Italy | 1 | 5 | Provinces and equivalents: metropolitan cities, free consortia, autonomous provinces, Aosta Valley |
| Philippines | 1 | 5 | Independent cities, the National Capital Region, component cities, and barangays |
| Chile | 1 | 3 | 346 communes but 345 municipalities; Cabo de Hornos manages a grouping |
| Tanzania | 1 | 6 | Mainland/Zanzibar split; divisions, wards, villages/streets, hamlets |
| Tuvalu | 1 | 2 | Nine islands but eight councils; Niulakita is administered as part of Niutao |
| Russia | 1 | 5 | Federal subjects, federal districts, administrative vs municipal districts, disputed-territory perspective |
| Nigeria | 1 | 4 | 36 states plus the Federal Capital Territory; 774 LGAs; six geopolitical zones |
| Indonesia | 1 | 4 | 38 provinces; 514 regencies/cities; 7,288 districts; 83,971 villages; special regions |
| Mexico | 1 | 5 | 32 entities; municipality count conflicts; Mexico City boroughs; intrastate regions |
| Canada | 1 | 6 | Provinces vs territories; statistical census divisions and subdivisions; ~3,700 municipal governments; upper tiers and boroughs |
| Australia | 1 | 3 | Nine internal states/territories; LGAs vary; unincorporated areas |
| Singapore | 1 | 6 | City-state; planning regions/areas/subzones; CDCs, town councils, survey districts |

The machine-readable catalog also records the Overture `2026-10-21.0` feature
counts for each first and second level. Those counts are evidence, not truth:

| Country | Overture regions | Overture counties | Catalogued first level |
| --- | ---: | ---: | --- |
| France | 13 | 97 | 18 regions |
| United Kingdom | 4 | 216 | 4 constituent countries |
| Bosnia and Herzegovina | 3 | 121 | 3 first-level units |
| India | 37 | 787 | 36 states and union territories |
| Japan | 47 | 1742 | 47 prefectures |
| Germany | 16 | 399 | 16 states |
| Spain | 20 | 50 | 19 communities and cities |
| Italy | 20 | 109 | 20 regions |
| Philippines | 18 | 82 | 18 regions |
| Chile | 16 | 56 | 16 regions |
| Tanzania | 31 | 195 | 31 regions |
| Tuvalu | 8 | 34 | 8 councils |
| Russia | 83 | 2304 | 83 federal subjects |
| Nigeria | 37 | 773 | 37 states and the FCT |
| Indonesia | 38 | 514 | 38 provinces |
| Mexico | 32 | 2475 | 32 federative entities |
| Canada | 13 | 1537 | 13 provinces and territories |
| Australia | 11 | 599 | 9 internal states/territories |
| Singapore | 5 | 55 | 5 planning regions |

The mismatches are the point. India has one more Overture region than the
catalogued count, and its district count is 790 in the Local Government
Directory rather than the earlier 802 snapshot. Bosnia has 121 county rows
against 143 municipalities. France has 97 county rows against 101 departments.
Germany has 399 against 400 (401 was the pre-July-2021 count). Italy has 109
against 110. Tanzania has 195 against 184 districts. Tuvalu's 34 county rows are
islets, not the eight councils. Russia has 2,304 against 1,893/1,823 districts.
Mexico has 2,475 against 2,462 municipalities or 2,478 municipality-level units.
Australia has 11 against 9 internal states and territories. A build must
reconcile these, not assume the dataset is the list.

## 5. What the catalog deliberately does not decide

- **Runtime scope keys.** Adding a level to progress, URLs, completion, and
  reset is a separate implementation project.
- **Picker design.** The catalog does not decide how a level is chosen.
- **Playable quality bar.** A level needs names, geometry, and a reviewed count
  before it can be playable; the catalog does not promote any level.
- **Global coverage.** Nineteen countries are catalogued. The catalog is
  designed to grow, not to claim that every country is covered.
- **Flags at scale.** The catalog records availability only; a licensed media
  pipeline is still needed.

## 6. Next steps

1. Cross-check the nineteen catalogued countries against official sources and
   change `verification` only when that is done.
2. Add the next batch, prioritising countries whose systems differ again:
   federal states with reserved powers, autonomous regions, city-states, and
   countries with strong parallel customary or urban systems.
3. The catalog is included in `npm run data:validate` through
   `scripts/canonical/administrativeSystems.ts`, which checks the schema, IDs,
   default and parent links, source references, count consistency, geometry
   claims, and the rule that a `cross-checked` level needs an official or
   dataset source.
4. Decide the runtime model: level-aware scope, progress key, URL, completion,
   review, and picker.
5. Pick the first 3-5 playable alternates with good geometry. The retained
   Overture inputs already cover the eight finer-level countries from
   TODO-02.
6. Measure geometry size and render cost before promising "all levels".

## 7. Adding a country

1. Identify every system that applies to the country, including overseas and
   autonomous parts.
2. For each system, list the levels and their relationships. Do not collapse
   parallel or overlapping levels into one list.
3. Pin a source revision for every level. Prefer an official source where one
   exists.
4. Record counts only when stated; otherwise use `varies` or `unknown`.
5. Record geometry availability separately. Use the retained Overture release
   counts as evidence, and note mismatches.
6. Add the country to the catalog and run the test.
7. Do not mark a level `verified` or `playable` without the corresponding
   review.

## 8. Related

- Decision ledger: `docs/ideas/playable-levels-decision.md`
- List audit and known gaps: `docs/data-foundation/playable-list-audit.md`
- Data flow map: `docs/architecture/data-and-user-flows.md`
- Retained sources: `data/canonical/README.md`
- Work queue: `TODO.md`
