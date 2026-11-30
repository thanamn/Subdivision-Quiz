# Playable list audit (draft for review)

Written 2026-11-08. Question: which subdivisions does each country's quiz list contain,
and is that the current first-level division, a deliberately different level, or stale?

## How this was measured

- **App counts and types:** read from the runtime data (`admin1.topo.json` after the load-time
  transforms), per country: 4,560 features across 251 country/territory codes.
- **Reference counts:** the earlier boundary bake-off baseline
  (`reports/boundary-bakeoff/admin-baseline-country.csv`, 2026-07-04, Wikidata P150 plus
  Wikipedia lead-text heuristics). It is **noisy** (for example Yemen 333, United States 21,
  Estonia 78) so it is only used as a hint. 101 countries match it, 106 differ, 22 have no
  reference and 22 special codes are not in it. A difference is not proof of an error.
- **Everything marked (verify)** comes from my own knowledge of recent reorganisations
  (cutoff June 2026) and has not been checked against a source in this repo.

## Proposed rule

1. **Default:** a country's list is its *current official first-level division*, using the
   latest information available. Accuracy wins.
2. **Exceptions are allowed but explicit:** a finer or different level may be used for
   playability (the United Kingdom's council areas is the existing example). Each exception
   needs a written reason and a review date.
3. **Prefer collections over replacement:** where both are useful, keep the official level as
   the country's default list and offer the finer one as a separate quiz collection
   (for example "France: regions" and "France: departments"). The canonical schema already has
   `quizCollections` for this.
4. **One level per list.** A single list must not mix levels or overlap.

## Findings

### A. Stale: out of date with the current official structure

| Country | App | Observed | Current (verify) |
| --- | ---: | --- | --- |
| Indonesia | 33 | **Fixed 2026-11-08**: now 38 provinces from Overture (`indonesia-replacement-slice.md`) | 38 provinces |
| Kazakhstan | 16 | **Fixed 2026-11-08**: now 20 (17 regions + Astana, Almaty, Shymkent), checked against Wikidata ISO 3166-2 | 17 regions + 3 cities |
| Nepal | 14 | **Fixed 2026-11-08**: now the 7 provinces | 7 provinces |
| Philippines | 118 | **Fixed 2026-11-08**: now 82 provinces plus Metro Manila (83) from Overture 2026-10-21.0 | 82 provinces |
| Latvia | 119 | **Fixed 2026-11-08**: now 42 units (35 municipalities and 7 state cities), confirmed against Overture 2026-10-21.0 | 42 units |
| Norway | 21 | **Fixed 2026-11-08**: now the 15 counties in force since 2024 from Overture 2026-10-21.0 | 15 counties |
| Myanmar | 14 | 7 states + 7 divisions | **Fixed 2026-11-08**: now 15 with the Naypyidaw Union Territory |
| North Macedonia | 84 | **Fixed 2026-11-08**: now 80 municipalities (70 outside Skopje plus its 10) | 80 municipalities |
| Vietnam | 34 | already updated at load time | 34, but done in `vietnam2025.ts` |

### B. Mixed levels inside one list

| Country | App | Mix |
| --- | ---: | --- |
| Slovenia | 193 | 181 municipalities + 12 statistical regions (the regions overlap the municipalities) |
| Hungary | 43 | 19 counties + 23 "urban counties" + Budapest |
| Uganda | 112 | 88 districts + 24 counties |
| Philippines | 118 | **Fixed 2026-11-08**: now 82 provinces plus Metro Manila (83), from Overture 2026-10-21.0 |
| Bosnia and Herzegovina | 18 | 10 cantons + 7 regions + 1 condominium |
| Mauritius | 16 | 8 districts + 6 cities + 2 dependencies |
| Azerbaijan | 78 | 67 districts + 11 municipalities |
| New Zealand | 24 | regional councils, unitary authorities, sub-Antarctic islands |
| Moldova | 40 | 35 districts + 3 cities + 1 territorial unit |

### C. A finer level than first-level (design decision needed)

| Country | App | Level in the list | Official first level (verify) |
| --- | ---: | --- | --- |
| United Kingdom | 232 | council areas (kept on purpose, "more fun") | 4 constituent countries |
| France | 101 | departments | 18 regions (13 metropolitan) |
| Italy | 110 | provinces | 20 regions |
| Spain | 52 | provinces + 2 autonomous cities (labelled "Autonomous Community" in the data) | 17 autonomous communities + 2 cities |
| Belgium | 11 | provinces + Brussels | 3 regions |
| Portugal | 20 | 18 districts + 2 autonomous regions | same, if districts are counted |
| Sri Lanka | 25 | districts | 9 provinces |
| Malawi | 28 | districts | 3 regions |
| Burkina Faso | 45 | provinces | 13 regions |
| Guinea | 34 | prefectures | 8 regions + Conakry |

Spain also has a labelling bug: provinces are typed "Autonomous Community" in the source.

### D. Not audited

- The 22 special codes (Kosovo, Taiwan, Palestine, Western Sahara, Antarctica, the sovereign
  base areas, and others) are outside the baseline and need their own policy.
- Roughly 100 countries match the heuristic reference and look consistent, but "matches a
  noisy reference" is not the same as "verified".

## Status and the ledger

The rule above is now enforced by data. `data/canonical/policies/playable-levels.json` lists
every country the app serves (251 codes) with its chosen level, status, expected count, reason
and review date. `npm run data:validate` fails when a country's count differs from its ledger
entry, when a list has no entry, or when an entry names a list the app lacks, so a list cannot
change silently. A deliberate change updates the ledger in the same commit.

| Status | Countries | Meaning |
| --- | ---: | --- |
| `official-first-level` | 196 | Current official first level, including the Overture replacement slices. |
| `documented-exception` | 1 | United Kingdom council areas, kept on purpose, official level named. |
| `pending-mixed-levels` | 1 | Section B: Azerbaijan still mixes rayons with overlapping city units; Overture needs hand curation. |
| `pending-finer-level` | 8 | Section C (without the UK and Portugal): finer than official; migration to a collection pending. |
| `unaudited` | 27 | Not individually verified. Count matches or differs from the noisy reference. |
| `special-unaudited` | 18 | Special codes outside the reference baseline; each needs its own policy. |

`unaudited` is deliberately not "verified". Moving a country to `official-first-level` should
cite the source it was checked against.

## What is left

1. Section B: Azerbaijan is the only mixed-level list left. Slovenia, Hungary, Uganda, Bosnia and
   Herzegovina, Mauritius, New Zealand and Moldova were migrated on 2026-11-08 (reviewed choices:
   Uganda districts rather than the four regions, Bosnia and Herzegovina the three entities with
   cantons left for a collection, New Zealand without Tokelau and the sub-Antarctic islands).
2. Section C: make the official level the default and move the finer level into a named
   collection (France, Italy, Spain, Belgium, Sri Lanka, Malawi, Burkina Faso, Guinea).
   Portugal was migrated to its 20 current first-level divisions and is no longer in this group.
3. Audit the remaining 27 `unaudited` countries, starting with those whose count differs from the
   reference, then the 18 special codes.

## Known data gaps

- **Greenland:** Overture's 6 current first-level divisions are five municipalities plus
  Pituffik/Thule Air Base. They do not include **Northeast Greenland National Park** (Natural
  Earth `GRL-2742`), which the replacement slice retired. The park is an unincorporated
  first-level area and the largest national park in the world. Restoring it would make Greenland
  7 units and needs a supplemental legacy-geometry path plus a ledger update.
- **Saint-Pierre and Miquelon:** the app serves the two communes (`Saint-Pierre`,
  `Miquelon-Langlade`), not the collectivity. The collectivity name is accepted as an alias for
  both as of 2026-11-30; whether the collectivity should be the single unit remains a level
  decision.

## Before changing a level

The first-level vs fun-level question is an open product decision, not a settled data rule.
Read `docs/ideas/playable-levels-decision.md` first. It records the UK precedent, the costs of a
level picker, and the progress/URL risks of adding alternate levels. Do not move a list or add a
level picker without resolving it.
