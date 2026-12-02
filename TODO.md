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

- [ ] **TODO-01 · Decide the playable-level policy** — `L` · product
  Is the promise one canonical first-level list per country, or the most fun
  list? Decide before changing defaults, adding a level picker, or moving lists
  into collections. Blocks TODO-03 and TODO-07.
  See `docs/ideas/playable-levels-decision.md`.

- [ ] **TODO-02 · Retain Overture inputs before the release window closes** — `M`
  Overture 2026-10-21.0 expires around **2026-12-20**. The 193 replacement jobs
  are retained, but France, Italy, Spain, Belgium, Sri Lanka, Malawi, Burkina
  Faso, Guinea and Azerbaijan are not. Retain what the next migrations need, or
  explicitly plan for a newer release.
  See `data/canonical/README.md`.

- [ ] **TODO-03 · Make the eight finer-than-first-level lists official** — `L`
  France, Italy, Spain, Belgium, Sri Lanka, Malawi, Burkina Faso, Guinea
  currently quiz a finer level. Make the official first level the default and
  move the finer list into a named collection. Depends on TODO-01/02.

- [ ] **TODO-04 · Curate Azerbaijan's mixed first level** — `M`
  The 78 units mix rayons with overlapping city units. Hand-curate the Overture
  list, record the policy, and update the ledger.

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
  both. Decide whether the collectivity should be the single unit. Depends on
  TODO-01.

---

## P1 · Experience

- [ ] **TODO-08 · Cross-tab progress sync** — `M`
  Two tabs can overwrite each other's progress. Listen for `storage` events and
  merge or reload the active scope, or warn on conflict.

- [ ] **TODO-09 · Detail-chunk failure recovery** — `M`
  A failed `detail/<ISO3>.topo.json` silently leaves the coarse world shape.
  Show a small "detail unavailable · retry" notice and retry the fetch.

- [ ] **TODO-10 · Improve the first load** — `M`
  The initial topology is a single ~5.8 MB fetch. Add a skeleton/percentage
  state, and evaluate splitting or streaming the topology by region.

- [ ] **TODO-11 · Welcome-back card** — `M`
  Returning players silently get restored progress. Show a short resume card
  with found/total, percent, and elapsed time, plus Continue / Start over.

- [ ] **TODO-12 · End-quiz summary** — `M`
  "End and reveal" still ends without closure. Reuse the result receipt with
  "practice the ones you missed" as the primary action.

- [ ] **TODO-13 · Personal bests and streak** — `M`
  Store best time/accuracy per scope and a first-click streak. Show them on the
  completion card and in the HUD.

- [ ] **TODO-14 · Undo for Skip and Show answer** — `M`
  Both are consequential and irreversible. Add a short undo toast that restores
  the previous target instead of a confirmation dialog.

- [ ] **TODO-15 · Better miss handling** — `M`
  "No exact match" should suggest the nearest accepted name ("Did you mean …?"),
  and the matcher should accept "Name, Country" for ambiguous answers.

- [ ] **TODO-16 · Tooltip on focus and Type-mode keyboard map** — `M`
  Keyboard users never see shape names because tooltips only fire on mouse
  move. Add focus tooltips, and let arrows pan / `+`/`-` zoom in Type mode.

- [ ] **TODO-17 · Timer fairness** — `S`
  The timer keeps counting while the tab is hidden. Pause on visibility change
  and show a "paused" state, or label it as elapsed real time.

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

- **Playable levels** — `docs/ideas/playable-levels-decision.md`. First level is
  still the default; the UK is a documented exception; alternate levels are
  undecided. Resolve before TODO-01/03/07.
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
