# Playable levels: decision ledger (decided 2026-12-05)

**Status:** decided 2026-12-05. The app is moving to a catalog-driven multi-level
model: the official first level stays the default, and other reviewed levels are
opt-in. Runtime work has not started. The catalog is
`data/canonical/systems/catalog.json`; the model and truth rules are in
`docs/data-foundation/administrative-systems/README.md`.
**Last updated:** 2026-12-05
**Owner:** product decision (thana)
**Related:** `docs/data-foundation/playable-list-audit.md`,
`data/canonical/policies/playable-levels.json`,
`data/canonical/policies/regions.json`, `docs/ideas/README.md`

This is the place to come back to before changing a country's playable level,
adding a level picker, or moving a list into a collection. Read the whole thing
before touching `playable-levels.json`; the issue ledger at the bottom is the
part that is easy to forget.

---

## 0. Decision (2026-12-05)

**Chosen model:** catalog-driven multi-level quizzes.

- The **official first level remains the default** for every country.
- Other reviewed levels are **opt-in alternates**, not replacements for the
  default.
- A country can have more than one **administrative system**. Systems and levels
  are recorded before any runtime work, including parallel and overlapping
  tiers.
- A level is `catalogued` before it is `verified`, and `verified` before it is
  `playable`. Geometry, names, flags, and counts are separate facts.
- The UK council-area list is no longer a one-off exception; it becomes an
  alternate under the England system. France, Italy, Spain, Belgium, Sri Lanka,
  Malawi, Burkina Faso, and Guinea follow the same pattern: official first level
  as default, finer list as an alternate.
- Azerbaijan's mixed list is split into its actual levels instead of being
  curated into one mixed quiz.

**Catalog:** nineteen countries chosen to stress the model. The first five are
France, the United Kingdom, Bosnia and Herzegovina, India, and Japan; the second
adds Germany, Spain, Italy, the Philippines, Chile, Tanzania, and Tuvalu; the
third adds Russia, Nigeria, Indonesia, Mexico, Canada, Australia, and Singapore.
See `docs/data-foundation/administrative-systems/README.md` and
`data/canonical/systems/catalog.json`.

**Not decided yet:** runtime progress keys, URLs, completion, reset, the picker
surface, the playable quality bar, and how quickly to expand beyond this catalog.

The options and costs below are retained as the context that led to this
decision. Where they conflict with this section, this section wins.

---

## 1. Why this exists

The site's premise is "first-level subdivisions." In practice that premise is
doing three jobs at once:

1. **Quiz identity** — the thing you name on the map.
2. **Data contract** — one canonical list per country, with a ledger and
   validation.
3. **Fun/difficulty dial** — how many units, how much local knowledge, how
   satisfying the map feels.

Those jobs conflict. The UK is the clearest case. The four constituent
countries are the official first level, but a four-click quiz is over
immediately. The app already chose the more fun list: **232 council areas**,
recorded as a `documented-exception` in the ledger. Belgium, France, Italy,
Spain, Sri Lanka, Malawi, Burkina Faso and Guinea are the opposite case: their
current lists are finer than the official level, recorded as
`pending-finer-level`.

So the product already makes exceptions. The open question is whether to keep
making them one at a time, or to build a general model for multiple levels.

---

## 2. Current facts (2026-11-30)

- **251 playable lists**, **4,567 subdivisions** in the world topology.
- Ledger status counts:

| Status | Countries | Meaning |
| --- | ---: | --- |
| `official-first-level` | 196 | Current official first level. |
| `pending-finer-level` | 8 | Finer than official; migration/collection pending. |
| `pending-mixed-levels` | 1 | Azerbaijan mixes rayons with overlapping city units. |
| `documented-exception` | 1 | United Kingdom council areas, kept on purpose. |
| `unaudited` | 27 | Count matches the noisy reference, not individually verified. |
| `special-unaudited` | 18 | Special codes outside the reference baseline. |

### The eight finer-than-first-level lists

| Country | Current list | Units | Official first level | Detail chunk? |
| --- | --- | ---: | --- | --- |
| France | departments | 101 | 18 regions | no |
| Italy | provinces | 110 | 20 regions | no |
| Spain | provinces + 2 autonomous cities | 52 | 17 communities + 2 cities | no |
| Belgium | provinces + Brussels | 11 | 3 regions | no |
| Sri Lanka | districts | 25 | 9 provinces | no |
| Malawi | districts | 28 | 3 regions | no |
| Burkina Faso | provinces | 45 | 13 regions | no |
| Guinea | prefectures | 34 | 8 regions | no |

Portugal used to be in this group; it was replaced with 20 current
first-level divisions and is now `official-first-level`.

### The UK precedent

- Current: **232 council areas** (`documented-exception`).
- Official: four constituent countries (England, Scotland, Wales, Northern
  Ireland).
- Reason in the ledger: council areas make a more playable quiz; the
  constituent countries remain the official level.

This is the model to either generalise or stop using. It is not a bug.

### Remaining coarse geometry

56 countries have no detail chunk, so their country map is drawn from the 4%
world geometry. The largest missing lists:

`GBR 232 · ITA 110 · FRA 101 · AZE 78 · VNM 63 · ESP 52 · JPN 47 ·
BFA 45 · IRL 34 · GIN 34 · MEX 33 · KOS 30 · MWI 28 · SRB 25 · LKA 25 ·
HKG 18 · NLD 15`

This is separate from the level decision but it interacts with it: adding a
level means adding geometry for that level.

### Source constraint

Overture public releases expire after about 60 days. The retained
2026-10-21.0 inputs cover the 193 replacement jobs, but **not** France, Italy,
Spain, Belgium, Sri Lanka, Malawi, Burkina Faso or Guinea. Retaining their
official regions from that release is easiest before roughly **2026-12-20**;
after that, a newer release means a fresh retention and review cycle.

Natural Earth cannot solve this: it has one Admin-1 layer per country, not a
choice of levels. It can supply a finer geometry for the *same* list, not a
different list.

---

## 3. Options

### A. Keep first level only

One canonical list per country, exceptions only where already documented (UK).

- **Pros:** smallest contract, easiest validation, simplest progress.
- **Cons:** France is a 101-unit quiz that is not first-level; the UK would be
  four units if the exception were removed; no good answer for "I want the
  counties."
- **Verdict:** internally consistent, but underdelivers on fun.

### B. Alternate levels as collections (recommended near term)

Keep one default list per country. Move the fun finer list into a named
collection, e.g. "French departments", "Italian provinces", "Spanish
provinces".

- **Pros:** the collection machinery already has its own scope key, URL,
  progress, completion and reset. No new progress model. Keeps one default per
  country. Easy to explain: "France is regions; departments are a collection."
- **Cons:** collections are a flatter, less obvious surface; discovery is
  weaker; the picker does not yet say "France also has departments."
- **Verdict:** most fun for the least new machinery. Recommended first step.

### C. A first-class level picker

Every country can declare several levels; the picker shows them.

- **Pros:** the honest model, best UX if done well, room for "official" vs
  "detail" vs "coarse."
- **Cons:** every key, URL, count, completion, reset, test and migration
  becomes level-aware. Requires curated data for every offered level. Uneven
  coverage is hard to explain.
- **Verdict:** right long-term model, too large to start with.

### D. Hybrid: default + opt-in alternates, no global promise

One default per country. Countries with a reviewed alternate get an explicit
"More levels" control in the picker; everyone else has one level.

- **Pros:** best of B and C without promising uniform coverage.
- **Cons:** still requires per-level progress keys and a picker model; the
  "some countries have more" story needs careful copy.
- **Verdict:** the likely end state if B proves popular.

---

## 4. Recommendation (historical, superseded by §0)

The recommendation below was written before the 2026-12-05 decision. Keep it as
context for why the smaller options were considered; the decision above is the
current policy.

1. **Do not redefine "first level" globally.** Keep it as the default and the
   public promise.
2. **Fix the eight defaults first.** France, Italy, Spain, Belgium, Sri Lanka,
   Malawi, Burkina Faso and Guinea should default to their official first
   level.
3. **Move the finer lists into collections now.** This uses existing
   machinery and gives the fun lists a home without a level system.
4. **Keep the UK as the documented exception** (or move council areas into a
   collection and restore the four constituents). Decide this explicitly; do
   not leave it implicit.
5. **Only build a level picker if usage shows people want it.** The trigger
   should be evidence, not enthusiasm: repeated collection use, requests, or
   people asking "where are the counties?"

This preserves the product promise, gives the fun lists a path, and avoids a
progress-model rewrite until it is justified.

---

## 5. Decisions needed before implementation

These are blocking. Do not start a level picker until they are answered.

1. **Promise:** is the contract "one canonical level per country" or "the most
   fun level per country"?
2. **Model:** are alternate levels collections, or a first-class level picker?
3. **UK:** is the council-area exception the model, or should the UK be
   regions/constituents with counties as a collection?
4. **Coverage:** is uneven coverage acceptable (some countries two levels, most
   one)?
5. **Progress:** is it acceptable that a level change creates a new progress
   key, or must old progress migrate?
6. **Sequencing:** do we finish the first-level audit (27 unaudited + 18
   special codes) before adding alternate levels?

---

## 6. Issue ledger

Status values: `open` (undecided), `blocked` (needs a decision above),
`ready` (can be done once the decision is made), `done`.

| ID | Area | Issue / risk | Next step | Status |
| --- | --- | --- | --- | --- |
| PL-01 | Product | "First level" currently means identity, data contract and difficulty at once. | Written: first level is the default; reviewed alternates are opt-in. | done |
| PL-02 | Product | No rule for when a country gets a fun list instead of the official one. | Decided: every reviewed level is an alternate; the official first level stays the default. | done |
| PL-03 | Data | One list per country has no place to declare alternates. | Pilot catalog uses `systems[]` and `levels[]`; runtime schema still pending. | in progress |
| PL-04 | Data | Ledger entries assume one list and one count per country. | Pilot schema records per-level counts; validation is still a test, not `data:validate`. | in progress |
| PL-05 | Progress | Progress keys are `scope + mode`; a second level would collide. | If C/D: add level to the key and migrate existing keys. | blocked |
| PL-06 | Progress | "Country complete" currently means the one list is complete. | Define complete per level; avoid double-counting. | blocked |
| PL-07 | Progress | Reset currently clears the active scope. | Define "reset this level" vs "reset all levels". | blocked |
| PL-08 | URLs | `?country=FR` implies one list. | Add `level=` only if C/D; keep old URLs working. | blocked |
| PL-09 | IA | Collections and levels would be two ways to say the same thing. | Pick one entry point per alternate list. | open |
| PL-10 | UI | The picker has no room or pattern for a second choice. | Prototype a level row or a "More levels" link. | ready |
| PL-11 | UI | Header/completion/review copy would need the level name. | Define labels ("France · Departments"). | ready |
| PL-12 | Sharing | Result text and links must name the level. | Extend share copy and URL tests. | ready |
| PL-13 | Sources | Only some countries have a reliable alternate level. | Inventory Overture/national sources per candidate. | in progress |
| PL-14 | Sources | Overture 2026-10-21.0 expires around 2026-12-20. | Retained on 2026-12-04 for the next nine migrations. | done |
| PL-15 | Licensing | New national sources need attribution and ledger entries. | Add source rows before ingest. | ready |
| PL-16 | Identity | Stable IDs must survive level changes and progress migration. | Define the crosswalk and retirement rules. | open |
| PL-17 | Curation | A picker full of thin or low-quality alternates is worse than none. | Set a quality bar: reviewed source + count + names. | in progress |
| PL-18 | Difficulty | Finer levels add many tiny units and harder searches. | Plan markers/insets and target-size rules. | ready |
| PL-19 | Scopes | World/region quizzes would mix countries on different levels. | Define whether that is allowed and how it is labelled. | open |
| PL-20 | Matching | Search index and aliases are built per active list. | Confirm no cross-level duplicate-name surprises. | ready |
| PL-21 | Performance | More geometry and more index entries per country. | Measure before adding all alternates. | ready |
| PL-22 | A11y | Level picker, longer headers, mobile wrapping. | Include in the eventual design. | ready |
| PL-23 | Trust | Silently changing a default level makes progress look lost. | Plan a migration or an explicit "new map" notice. | open |
| PL-24 | Onboarding | Help copy assumes one list per country. | Update the tutorial if levels become visible. | ready |
| PL-25 | Maintenance | Every added level is another list to audit, update and validate. | Budget review time per level. | open |
| PL-26 | Evidence | We have no usage data to justify a level picker. | Decide what would count as demand. | open |
| PL-27 | Consistency | UK already has an exception; other countries do not. | Decided: council areas become an England alternate, not an exception. | done |
| PL-28 | Scope | The fun list is tempting as the default everywhere. | Decided: official first level stays the default. | done |

---

## 7. If we choose collections (B) — checklist

1. Choose the first 3–4 alternates (suggested: French departments, Italian
   provinces, Spanish provinces, Belgian provinces).
2. Retain the source (Overture or national), with license and retrieval date.
3. Build canonical records, stable IDs and names; keep old progress in mind.
4. Add a collection policy entry and a scope URL (`?collection=...`).
5. Add the collection to the picker and a "More levels for France" link from
   the France row.
6. Update the country default to the official first level and update the
   ledger for both lists.
7. Add tests: counts, per-collection progress isolation, URL round-trip,
   completion text.
8. Document the migration note for anyone with old France progress.

## 8. If we choose a level picker (C/D) — checklist

1. Extend `Scope` (or add a level-bearing scope) and every key/URL helper.
2. Add `levels[]` to the ledger and validate each level's count.
3. Add a level selector to the picker (default preselected; keyboard and
   screen-reader support).
4. Make header, completion, review, share and reset level-aware.
5. Migrate existing progress keys; never silently drop progress.
6. Decide how "country complete" and country glow work across levels.
7. Test URL round-trips, progress isolation, and the picker on mobile.

## 9. Do not forget

- The UK exception is already live; changing it will move 232 units.
- Progress is per scope today; a second level without a key change will
  overwrite or merge progress.
- Collections already provide separate progress; use that before inventing a
  new key.
- Do not promise uniform multi-level coverage; sources are uneven.
- Do not add a level without a reviewed source, a ledger entry, and tests.
- Do not make a finer list the default just because it is more fun.

## 10. Related reading

- `docs/data-foundation/playable-list-audit.md` — the per-country audit and
  "What is left."
- `data/canonical/policies/playable-levels.json` — the live ledger.
- `data/canonical/policies/regions.json` — collections.
- `src/geo/scope.ts` — scope keys and labels.
- `src/quiz/progressStorage.ts` — progress keys.
- `docs/ideas/README.md` — index of open ideas and decisions.

## 11. Changelog

- **2026-11-30:** created. Captures the first-level vs fun-level tension, the
  UK precedent, the eight pending lists, source constraints, options, and 28
  open issues. No decision taken.
