# TODO

The living work queue for Subdivision Quiz. Ideas live in `docs/ideas/` until
they are scheduled here; this file is the canonical list of what is left.

**How to use it**

- Add new work with the next `TODO-##` number. Keep one line per item and link
  the detailed document instead of duplicating it.
- Move finished items to **Done recently** with the date and commit.
- Priority: **P0** now, **P1** next, **P2** later, **P3** polish.
- Effort: **S** under an hour, **M** a session, **L** a project.
- Never edit generated files under `public/data/`; link the canonical policy or
  decision instead.

**Related**

- Open product decisions: `docs/ideas/playable-levels-decision.md`
- Design idea bank: `docs/ideas/design-polish-2026-11.md`
- Data audit and known gaps: `docs/data-foundation/playable-list-audit.md`
- Data and user flows: `docs/architecture/data-and-user-flows.md`
- Map picker ideas: `docs/ideas/map-picker.md`

---

## P0 · Data correctness

- [ ] **TODO-03 · Add the eight finer lists as alternates** — `L`
  France, Italy, Spain, Belgium, Sri Lanka, Malawi, Burkina Faso, Guinea
  currently quiz a finer level. The Chile pilot now proves the runtime model
  (level-aware scope, URL, progress key, picker, and level chunks); the
  remaining work for these eight is the default swap: replace the world
  topology with the official first level, keep the finer list as an alternate
  chunk, and migrate existing progress. The `2026-10-21.0` inputs for both
  levels are retained. The extract's unit counts need review first: Malawi has
  82 county rows for 28 districts, Italy 109 counties for 110 provinces, and
  France 13 Overture regions for the 18-region official list (overseas regions
  are modelled separately).

- [ ] **TODO-04 · Curate Azerbaijan's mixed first level** — `M`
  The 78 units mix rayons with overlapping city units. The retained Overture
  extract has 80 first-level rows. Hand-curate the list, record the policy, and
  update the ledger.

- [ ] **TODO-05 · Audit the remaining unaudited lists** — `L`
  27 `unaudited` countries plus 18 special codes. Start with count mismatches,
  then the special codes (Kosovo, Taiwan, Palestine, Western Sahara, base
  areas, Antarctica and others).

- [ ] **TODO-06 · Restore Northeast Greenland National Park** — `M/L`
  Greenland is six units (five municipalities plus Pituffik); Overture omits
  the national park, and the Natural Earth row `GRL-2742` was retired. Add it
  as a seventh unit using retained legacy geometry, update identity/ledger
  counts, and regenerate the world + detail geometry.

- [ ] **TODO-07 · Decide Saint-Pierre and Miquelon's level** — `M`
  The app quizzes the two communes; the collectivity name is now an alias for
  both. Under the multi-level model, decide whether the collectivity or the
  communes should be the default, and whether the other becomes an alternate.

- [ ] **TODO-29 · Complete the administrative systems catalog** — `L`
  Nineteen countries are catalogued in `data/canonical/systems/catalog.json`
  (France, UK, Bosnia and Herzegovina, India, Japan, Germany, Spain, Italy,
  Philippines, Chile, Tanzania, Tuvalu, Russia, Nigeria, Indonesia, Mexico,
  Canada, Australia, Singapore). The catalog is now checked by
  `npm run data:validate`; 39 of 111 levels are cross-checked against 28
  official sources, and 72 still need that pass.
  See `docs/data-foundation/administrative-systems/README.md`.

---

## P1 · Experience

- [ ] **TODO-09 · Detail-chunk failure recovery** — `M`
  A failed `detail/<ISO3>.topo.json` silently leaves the coarse world shape.
  Show a small "detail unavailable · retry" notice and retry the fetch.

- [ ] **TODO-10 · Improve the first load** — `M`
  The initial topology is a single ~5.8 MB fetch. Add a skeleton/percentage
  state, and evaluate splitting or streaming the topology by region.

- [ ] **TODO-11 · Welcome-back card** — `M`
  Returning players silently get restored progress. Show a short resume card
  with found/total, percent, and elapsed time, plus Continue / Start over.

- [ ] **TODO-13 · Personal bests and streak** — `M`
  Store best time/accuracy per scope and a first-click streak. Show them on the
  completion card and in the HUD.

- [ ] **TODO-14 · Undo for Skip and Show answer** — `M`
  Both are consequential and irreversible. Add a short undo toast that restores
  the previous target instead of a confirmation dialog.

- [ ] **TODO-16 · Tooltip on focus and Type-mode keyboard map** — `M`
  Keyboard users never see shape names because tooltips only fire on mouse
  move. Add focus tooltips, and let arrows pan / `+`/`-` zoom in Type mode.

- [ ] **TODO-18 · Review grouping and state badges** — `M`
  Group answers by country with progress, show Found/Revealed/Wrong badges, and
  pair each wrong click with the target it missed.

- [ ] **TODO-19 · Picker improvements** — `M`
  Sort unfinished/recent maps first, add a Recently played row, starter chips
  after the tutorial, and a keyboard hint. Previews are a separate bet
  (`docs/ideas/map-picker.md`).

- [ ] **TODO-20 · Daily seeded map** — `L`
  A date-seeded scope + mode, identical for everyone, with a share line. No
  backend needed. Promotes return visits and sharing.

---

## P2 · Polish and performance

- [ ] **TODO-21 · Consolidate the visual tokens** — `M`
  Replace the remaining hardcoded palette and type values with the tokens in
  `redesign-base.css`. The design pass counted 58 unique hex colours and 33
  font sizes across `src/styles`.

- [ ] **TODO-22 · Mobile world-map framing** — `M`
  Portrait world mode leaves a large band of empty water. Make the map stage
  aspect-aware, or use the space for a second inset / the HUD.

- [ ] **TODO-23 · Map hover performance** — `M`
  Tooltip updates set React state on every pointer move. Move position updates
  to a ref/rAF and keep hover state out of the app-level state.

- [ ] **TODO-24 · Prefetch the next detail chunk** — `S`
  Start loading a country's detail chunk on picker hover/focus so opening a
  map feels instant.

- [ ] **TODO-25 · Accessibility pass** — `M`
  Test 200% zoom, touch target sizes, focus rings on map shapes, screen-reader
  prompts in Click mode, and reduced-motion camera moves.

- [ ] **TODO-26 · Update GitHub Actions** — `S`
  The deploy workflow still targets Node 20 actions (`checkout@v4`,
  `setup-node@v4`, `upload-artifact@v4`). Move to supported versions before
  GitHub removes the compatibility shim.

- [ ] **TODO-27 · Clean up stale branches and scratch** — `S`
  Decide whether to tag and delete the five July/August experiment branches,
  and whether `.claude/`, `docs/chat-digests/`, `reports/` and `tools/` should
  be committed, ignored, or removed.

---

## Open decisions

- **Playable levels** — decided 2026-12-05: catalog-driven multi-level model,
  first level default, reviewed alternates opt-in. See
  `docs/ideas/playable-levels-decision.md`; runtime work is tracked by TODO-03
  and TODO-29.
- **Practice persistence** — practice is session-only and not in the URL.
  Decide whether it should survive a reload.
- **Cross-tab semantics** — last-writer-wins today; decide merge vs reload vs
  warning before TODO-08.

---

## Known quirks (not scheduled)

- Picker progress rings show only that scope's own progress, not World progress.
  This is correct but can look empty next to coloured World units.
- A late native-name fetch can overwrite a fresh answer notice.
- The share card is always the light paper theme, even from dark mode. This is
  currently a brand choice.
- Review filters/sorts the full active list on open. Fine at 4,567 units; may
  need virtualisation if lists grow.
- The map URL and history are per scope/mode; practice is not represented.

---

## Done recently

- **2026-12-14** — Added the first level-aware runtime slice for Chile: 16
  regions as the default and 56 provinces as an opt-in alternate. The app now
  supports `?country=CHL&level=province`, separate progress keys, a level
  picker, lazy level chunks, and level-aware completion/share labels. Retained
  Chile's Overture province geometry before the release window closed.
- **2026-12-09** — Cross-checked 39 of 111 catalogued levels against 28 official
  government sources and wired the catalog into `npm run data:validate`.
  Corrected India districts to 790, English districts to 296, Italy's second
  level to 107, and clarified Canada's census subdivisions, Mexico's CDMX
  borough count, Tuvalu's eight councils, and Russia's 83-versus-89 perspective.
- **2026-12-09** — Added the third catalog batch: Russia, Nigeria, Indonesia,
  Mexico, Canada, Australia, and Singapore. The catalog now covers 19 countries,
  27 systems, 110 levels, and 83 pinned sources, including federal subjects,
  disputed-territory perspective, statistical census divisions, and a city-state
  with overlapping planning, community, and electoral systems.
- **2026-12-08** — Added the second catalog batch: Germany, Spain, Italy, the
  Philippines, Chile, Tanzania, and Tuvalu. The catalog now covers 12 countries,
  20 systems, 78 levels, and 56 pinned sources, and was renamed from
  `pilot.json` to `catalog.json`. The schema gained an optional structural
  `note` and a `varies` official status for levels whose legal form differs by
  region.
- **2026-12-05** — Decided the playable-level policy: catalog-driven multi-level
  model, official first level as the default, reviewed alternates opt-in. Added
  the five-country administrative-systems pilot (France, UK, Bosnia and
  Herzegovina, India, Japan), its schema, truth rules, and a test that pins
  sources and catches dangling parent/source links.
- **2026-12-04** — Retained `2026-10-21.0` extract and both geometry tiers for
  the nine countries the next migrations need. The config and extract now cover
  202 jurisdictions; France, Italy, Spain, Belgium, Sri Lanka, Malawi, Burkina
  Faso and Guinea keep the official and finer levels, Azerbaijan keeps its
  first level. Also fixed the importer's Windows relative-path error.
- **2026-12-03** — Timer pauses while the tab is hidden and resumes on return.
- **2026-12-03** — Progress written by another tab reloads the active scope.
- **2026-12-03** — “End and reveal” opens the result receipt with an Ended state.
- **2026-12-03** — Opt-in Spelling help (off by default) suggests close names
  after a miss; “Name, Country” disambiguation.
- **2026-12-01** — Saint-Pierre abbreviations and collectivity aliases; known
  Greenland park gap documented (`abfbc64`).
- **2026-12-01** — Stable type feedback row: fixed height, flags, 16px padding,
  vertical centering (`7117e68`, `2191683`, `636800b`).
- **2026-11-30** — All 251 countries have detail chunks; review search/filter/
  page/locate; practice-missed sessions; shareable PNG; picker progress rings;
  dark study theme (`8eb3254`).
- **2026-11-30** — Practice isolated from the map timer/stats (`8a7f9fb`).
- **2026-11-30** — Chile common-name aliases; canonical records honour the
  displayed name and editorial aliases (`8fffc1d`).
- **2026-11-30** — Playable-level decision ledger, design idea bank, data/user
  flow map.

---

## Idea bank (not scheduled)

Promote an item into the queue only when it is ready to be worked on.

- `docs/ideas/design-polish-2026-11.md` — UI, microinteractions, completion,
  review, share, accessibility, performance.
- `docs/ideas/map-picker.md` — map previews and picking a scope on the map.
- `docs/ideas/playable-levels-decision.md` — the level-policy decision and its
  28 tracked issues.
