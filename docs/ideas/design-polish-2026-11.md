# Design ideas: polish, feedback, and game feel

Notes from a design pass on 2026-11-30, checked against the running app at
1440x900 (desktop) and 390x844 (mobile), plus the source. Sizes are `S` (under
an hour), `M` (a session), `L` (a project).

> **2026-11-30 update:** A1–A3, B1, C1, C9, D1/D3, E4 and G6 shipped, together
> with all-country detail chunks, review search/filters/page-through, practice
> missed, the shareable result image, picker progress rings and the dark study
> theme. The rest of this document is still the idea bank.

Lenses used: Refactoring UI (visual system), Microinteractions (Saffer),
UX heuristics (Krug/Nielsen), and top-design (signature moments).

---

## Scorecard for the current build

| Lens | Score | Failing diagnostic rows | First fix |
| --- | ---: | --- | --- |
| Refactoring UI | 7/10 | Values are off-scale: 58 unique hex colours and 33 font sizes across `src/styles`; pending land vs. water is low-contrast and metric labels are 0.67rem. | Tokenise colour, type, and spacing; delete the legacy hardcoded palette. |
| Microinteractions | 6/10 | Rules are surprising (auto-commit mid-word), loops never evolve (tutorial is one-shot), and some triggers do not show state (projection toggle). | Fix commit rules; move feedback next to the input; add a completion moment. |
| UX heuristics | 6/10 | Error recovery ("No exact match" with no suggestion), no undo/back after Show answer/Skip or map choice, several ambiguous labels ("Options", "One/All matches", icon-only map controls). | Progressive hints, undo toasts, clearer labels, history-aware navigation. |
| Top design | 6.5/10 | No signature completion moment; motion is functional but not choreographed; the map is immersive but the end of a run just... stops. | Build a result receipt + map camera language. |

Bands follow each skill's rubric: the UI is competent and coherent, but a
first-time visitor would not screenshot it or describe a moment to a friend.

---

## Found while auditing (fix before polish)

These came out of actually playing, not reading code. They are data/behaviour
bugs, not design opinions.

1. **Vatican City renders an empty map.** `?country=VAT` shows one subdivision
   in the HUD and zero `<path>` elements. Likely the replacement-slice geometry
   is empty or collapses at topology quantisation.
2. **Tuvalu renders as a giant triangle.** `?country=TUV` produces a single
   three-point polygon spanning most of the stage. Looks like a country-level
   polygon was written as the subdivision's geometry.
3. **Typing a spaced name slowly commits halfway and leaves the tail behind.**
   Typing "Vatican City" at human speed ends with `City` still in the input,
   because `handleQueryChange` auto-adds at "Vatican" and then clears the field
   while the remaining keystrokes land. This is the single most visible
   microinteraction flaw in the app.
4. **World Click mode can ask for Kavadarci with no country clue.** Random
   target selection ignores how findable a unit is at the current zoom, so a
   municipality in North Macedonia can be the very first target on a world map.
5. **Mobile world map is mostly empty water.** A 364x494 stage fits a ~230px
   tall world map, leaving ~265px of blank sea.
6. **On mobile, find-mode actions sit above the target prompt.** You read
   Hint / Skip / Show answer before you read what you are looking for.
7. **Review truncates at 48 in World (120 elsewhere)** with only a one-line
   note. 4,519 completed subdivisions are unreachable from the UI.
8. **Back leaves the site.** Scope and mode changes use `replaceState`, so
   the browser back button never returns to the previous map.

---

## A. The answer field and guess feedback

- **A1 · Inline result strip** `S` · `App.tsx`, `redesign-workspace.css`
  Feedback currently lands in the notice bar at the far side of the input on
  desktop, so the eye has to travel. Render the last result ("Added Bavaria ·
  Germany") directly under the field, with a 2.5s auto-hide and a polite live
  region. Keep the far-right notice for ambient status only.
- **A2 · Input state ring** `S` · `controls.css`
  Give the field four states: idle (sea), found (green flash), duplicate
  (amber), no-match (coral). 120ms in, 400ms out. The visual state should
  encode the outcome even before the text is read.
- **A3 · Fix the auto-commit rule** `M` · `useTypeQuiz.ts`
  Commit only when the query is a complete name and no longer name starts with
  it, or on Enter/Tab. While typing, show a ghost preview under the field
  ("Bavaria → Freistaat Bayern, Germany") with Tab to accept. Never clear the
  input mid-word.
- **A4 · Did-you-mean** `M` · `useTypeQuiz.ts`, `nameIndex.ts`
  "No exact match. Did you mean Haut-Katanga?" using edit distance over the
  normalized index, with click-to-fill. Turns a dead end into a learning
  moment, and matches the site's forgiving-spelling policy.
- **A5 · Duplicate feedback with a map pulse** `S` · `useTypeQuiz.ts`,
  `QuizMap.tsx`
  "Already found — Hokkaidō, Japan" should also pulse that shape once, using
  the existing focus request. Now the user learns *where* it was, not just that
  it was taken.
- **A6 · Recent guess chips** `M` · new component
  Show the last three accepted answers as chips under the field; clicking one
  pans/pulses that shape. This revives `RecentList` (currently only used by the
  old bake-off harness) and gives short-term memory a home.
- **A7 · Keyboard contract** `S` · `App.tsx`, `useTypeQuiz.ts`
  `/` or any letter focuses the field; `Esc` clears; `Cmd/Ctrl+Z` undoes the
  last guess; `↑` recalls the previous query. Document the whole set in Options
  or the tutorial's second page.
- **A8 · Accept "Name, Country"** `S` · `useTypeQuiz.ts`
  "Springfield, United States" should disambiguate directly instead of showing
  the full ambiguity list. It is the phrase users already type.
- **A9 · Accepted-name reveal** `S` · `AnswerListItems.tsx`
  After a find, show one alternate spelling ("also Hokkaidō / 北海道") so the
  matcher's generosity is visible. Right now aliases are invisible magic.
- **A10 · Enter button state** `S` · `TypeGuessForm.tsx`
  Empty field: disabled arrow. Typing: active Enter. Success: check + "Added"
  for 700ms, then reset. Small, but it makes the primary action feel alive.

## B. Map feel

- **B1 · Country borders layer** `M` · `QuizMap.tsx`, `mapGeometry.ts`
  Dissolve country outlines once and draw them at ~1.4px above the 0.85px
  subdivision lines. World mode currently reads as confetti; country grouping
  is the single biggest legibility win available, and the dissolve helper
  already exists for the reveal outline.
- **B2 · Land/water contrast** `S` · `redesign-map-colors`
  Deepen water slightly and lift pending land. Keep it quiet enough that found
  colours still pop, but make coastlines readable at a glance.
- **B3 · Hover lift everywhere** `S` · `map.css`
  Every shape should acknowledge hover, not only found ones. A 2% brightness
  lift plus cursor change costs nothing and makes the map feel instrumented.
- **B4 · Tooltip on focus + throttled movement** `M` · `QuizMap.tsx`
  Keyboard users never see names because `showTooltip` only fires from mouse
  events. Add focus/blur tooltips and update position on `requestAnimationFrame`
  instead of setting state on every `mousemove`.
- **B5 · Wrong-click shake** `S` · `MapShapes.tsx`, `animations.css`
  Keep the coral flash, add a 180ms 2px x-shake to the clicked shape, and name
  the country in the notice ("That was Albania — the target is in North
  Macedonia" only after a wrong click, not before).
- **B6 · Correct-click label** `S` · `MapShapes.tsx`
  Anchor the accepted name at the shape centroid for ~900ms, then fade. It
  confirms the hit where the eyes already are, instead of in a corner panel.
- **B7 · Camera language** `M` · `QuizMap.tsx`
  On reveal, zoom to the target, hold 1.2s, then ease back to the session view
  with a "Back to map" chip. Right now reveal zooms and strands you there.
- **B8 · Hint ladder pips** `S` · `FindActions.tsx`
  Three dots under Hint showing `hintLevel / MAX_FIND_HINTS`, with a tooltip
  naming each step. The outline appears without explaining that it can tighten.
- **B9 · Zoom readout + reset affordance** `S` · `MapControls.tsx`
  Show "1.0×" or "2.4×" next to the zoom buttons; make reset only prominent
  when zoomed. The control currently has no visible state.
- **B10 · Pan bounds + snap back** `M` · `QuizMap.tsx`
  d3 zoom lets the map be dragged almost entirely off-screen. Clamp the
  translate extent to the staged map, or spring back when the drag ends.
- **B11 · Tiny markers as first-class targets** `M` · `MapShapes.tsx`
  Invisible hit circle at `r + 6/zoom`, a distinct diamond silhouette, and a
  focus tooltip ("Small place — 2 px at this zoom"). Current markers are
  precise but fiddly, especially on touch.
- **B12 · Projection as a labelled choice** `S` · `MapControls.tsx`
  Replace the mystery globe icon with a small menu: Mercator (default) /
  Equal Earth, with a one-line distortion note. The current toggle changes the
  map with no visible state.
- **B13 · Subtle graticule at zoom** `M` · `QuizMap.tsx`
  Faint latitude/longitude lines that fade in past ~1.5×, like an atlas. It
  gives the map identity and helps orientation without adding chrome at rest.
- **B14 · Map as navigation** `L` · `QuizMap.tsx`, `ScopePicker.tsx`
  In Type mode, double-clicking a country could offer "Quiz this country".
  Careful: never make a single click change scope while guessing.
- **B15 · Arrow keys in both modes** `M` · `QuizMap.tsx`
  Keyboard navigation only exists in Click mode. In Type mode, arrows should
  pan the map and `+`/`-` zoom, with the field keeping letter keys.

## C. Click/Find mode

- **C1 · Progressive hints that teach** `M` · `useFindQuiz.ts`
  Hint 1 names the country and frames it; Hint 2 outlines the target's
  neighbours; Hint 3 tightens to the current box. Each step should say what it
  did, and the HUD pips should reflect it. This also fixes the "Kavadarci on a
  world map" problem without removing hard targets.
- **C2 · Visibility-aware target pool** `M` · `useFindQuiz.ts`, `mapGeometry.ts`
  Exclude units whose on-screen area at 1× is below a threshold (reuse
  `tinyScreenSize`) unless the user has tiny markers on or has zoomed in. A
  random draw should not hand a first-time player a 3px municipality.
- **C3 · Difficulty preset in Options** `S` · `App.tsx`
  "World: major units only" default vs. "Everything". Explain the trade-off in
  one line. Country scopes stay complete.
- **C4 · Warm-up round** `M` · `useFindQuiz.ts`
  For the first three targets of a new scope, prefer large, well-known units.
  Difficulty should ramp, not be uniformly random.
- **C5 · Scoring that means something** `M` · `ProgressStats.tsx`
  Wrong clicks, hints, skips, and reveals are tracked but never resolved into a
  score or accuracy figure. Decide the formula (e.g. accuracy = correct first
  clicks / targets) and show it at completion and in Review.
- **C6 · Undo for Skip and Show answer** `M` · `useFindQuiz.ts`
  Both are consequential and currently irreversible. A 5s "Undone" toast that
  restores the previous target is friendlier than a confirmation dialog.
- **C7 · Pin the revealed answer** `S` · `QuizMap.tsx`
  After Show answer, keep the name tooltip pinned to the shape until the next
  target starts, so the association is visible, not just the colour.
- **C8 · Prompt hierarchy: name first, country second** `S` · `FindPrompt.tsx`
  "Find" eyebrow, subdivision name at ~1.35rem, "North Macedonia" beneath it,
  flag beside the country rather than an obscure subdivision emblem. The
  current prompt leads with local names and an emblem.
- **C9 · Reorder mobile actions** `S` · `redesign-responsive.css`
  Put the prompt above Hint/Skip/Show answer below 720px. Target first, actions
  second.
- **C10 · Dock the prompt in empty water** `M` · `redesign-map-drawer.css`
  On desktop country scopes with portrait shapes (San Marino, Monaco), there is
  a large empty margin. Dock the prompt there instead of covering the map's
  top-left.
- **C11 · Skip queue with a visible rule** `S` · `useFindQuiz.ts`
  Skipped units should return after N other targets, and the notice should say
  so ("back after 3 more"). Today "can come back later" is vague.
- **C12 · "Locate country" as a free first hint** `S` · `useFindQuiz.ts`
  In world mode, the first hint could be free and country-level, counting as a
  hint but not a reveal. It preserves challenge while removing pure guesswork.

## D. Completion and session

- **D1 · Result receipt (signature moment)** `L` · new component
  After confetti, slide in a paper-style card: scope, time, found/total,
  accuracy, hints/reveals, personal-best delta, and four actions (Share,
  Review, Play again, Next map). Dismissible, never blocking. Right now the
  completion state is a notice line and a progress bar at 100%.
- **D2 · Shareable result card** `M` · `App.tsx`
  Render a small SVG/PNG (scope silhouette + stats + brand mark) and use the
  Web Share API on mobile, clipboard + download on desktop. The current share
  action copies prose and reports it in the notice bar, which is easy to miss.
- **D3 · Reduced-motion celebration** `S` · `CompletionConfetti.tsx`
  When `prefers-reduced-motion` is set the confetti is hidden entirely, so
  those users get no completion moment at all. Show the receipt card with a
  static accent border instead.
- **D4 · Country-complete toast** `S` · `useCompletionEffects.ts`
  The glow is good; add an in-map toast with the flag and country name, and a
  progress ring in the picker. This is the moment that makes World mode feel
  winnable in pieces.
- **D5 · Personal bests per scope** `M` · `progressStorage.ts`
  Store best time and best accuracy per scope key. Show "New best" on the
  receipt and a small PB line in the HUD. Cheap retention with no backend.
- **D6 · First-click streak** `M` · `useFindQuiz.ts`
  Consecutive correct first clicks, shown as a quiet flame/count, reset by a
  wrong click, hint, skip, or reveal. Report best streak at completion. Adds
  tension without changing the rules.
- **D7 · Define the timer's behaviour** `S` · `useQuizTimer.ts`
  The timer keeps counting while the tab is hidden. Either pause on
  `visibilitychange` and show a "paused" chip, or state plainly that time runs
  until completion.
- **D8 · Welcome-back card** `M` · `App.tsx`
  Returning users silently get restored progress. A one-line card ("1,204
  found · 26% · 12:41") with Continue / Start over acknowledges the loop and
  explains why the map is already coloured.
- **D9 · End-quiz summary** `M` · `App.tsx`
  "End and reveal" currently flips every answer to coral with no closure. Show
  the same receipt, with "Practice the ones you missed" as the primary action.
- **D10 · Milestones at 25/50/75%** `S` · `ProgressStats.tsx`
  Add ticks to the progress track and a single quiet notice at each threshold
  ("Halfway — 2,284 left"). Do not confetti at milestones; save it for the end.
- **D11 · Make reset scope explicit** `S` · `SessionMenu.tsx`
  Copy should say "Reset Vatican City only" or "Reset this map", since progress
  is per scope. "Reset progress" sounds global and makes people hesitate.

## E. Navigation and the scope picker

- **E1 · Progress rings in the picker** `M` · `ScopePicker.tsx`
  Each country row gets a small ring and "12 / 23"; sort options by unfinished
  first, with a "Continue" section for recently played maps. Choosing a map is
  currently a blind choice about length.
- **E2 · Map previews** `L` · see `docs/ideas/map-picker.md`
  Keep the existing idea: a tiny silhouette per list, dissolved once at build
  time. This pairs well with progress rings.
- **E3 · Starter chips after the tutorial** `S` · `TutorialOverlay.tsx`
  Four chips: Japan, France, United States, Brazil, plus "World (hard)". World
  as the default first map is a wall of anonymous shapes.
- **E4 · History-aware scope changes** `S` · `usePersistedPreferences.ts`
  Use `pushState` when scope or mode changes, `replaceState` for same-state
  updates. Then Back returns to the previous map instead of leaving the site.
- **E5 · Recently played row** `S` · `ScopePicker.tsx`
  Three to five recent scopes at the top of the picker, with the last one
  preselected.
- **E6 · Keyboard hint in the picker** `S` · `ScopePicker.tsx`
  "↑↓ to move · Enter to choose" under the search field. The arrow-key support
  exists but is invisible.
- **E7 · Sticky region headers** `M` · `ScopePicker.tsx`
  Group the country list by region with sticky headers and counts. Region is
  currently only a subtitle per row, which makes a 251-row list hard to scan.
- **E8 · Surprise me** `S` · `ScopePicker.tsx`
  A shuffle action that jumps to a random country with at least 5 subdivisions.
  Good for discovery and for demoing the app.
- **E9 · Daily seeded map** `L` · new module
  A date-seeded scope + mode, identical for everyone, with a share line. No
  backend needed; the seed can live in the URL.
- **E10 · Better empty search state** `S` · `ScopePicker.tsx`
  "No matching maps" should offer "Search World", "Clear search", or the
  nearest match instead of a dead end.

## F. Review drawer

- **F1 · Filter chips** `M` · `SidePanel.tsx`
  All / Found / Revealed / Wrong, plus a country filter. Wrong clicks are
  currently a separate top section that disappears as soon as you make a
  correct click.
- **F2 · Stop truncating at 48** `M` · `CompletedList.tsx`
  Use incremental loading or virtualisation instead of "Showing first 48 of
  4,567". The truncation is invisible until you need it, then it blocks the
  core review loop.
- **F3 · Group by country** `M` · `CompletedList.tsx`
  Country headers with "8 / 12" progress and collapse. This mirrors how people
  think about world progress and makes long lists scannable.
- **F4 · Zoom-to-item** `S` · `AnswerListItems.tsx`
  Hovering highlights (good); add a locate button per row that pans the map to
  the shape. Clicking a row currently only sets the active id, which does
  nothing visible when the shape is off-screen.
- **F5 · State badges and accepted names** `S` · `AnswerListItems.tsx`
  Mark each row Found / Revealed / Wrong with an icon, and show one alternate
  spelling. The list currently looks identical regardless of how it was won.
- **F6 · Practice selection** `L` · `App.tsx`
  "Practice these" starts a filtered run from the current filter or selection
  (missed only, wrong only, one country). This is the bridge from review back
  into play.
- **F7 · Mobile sheet affordances** `S` · `redesign-map-drawer.css`
  Add a drag handle and swipe-to-dismiss, and set `overscroll-behavior: contain`
  so scrolling the list does not move the page behind it.
- **F8 · Pair wrong click with its target** `M` · `WrongClickList.tsx`
  "You clicked X · target was Y" is more instructive than a flat list of
  mistakes. Store the target id alongside the wrong id.

## G. Visual system and layout

- **G1 · One palette** `M` · all styles
  There are 58 unique hex values, and a second hardcoded palette survives in
  `panel.css`/`map.css` (`#0f8b8d` vs `--sea #0b766e`, `#172126` vs
  `--ink #13282c`). Replace every literal with a token; keep `redesign-base.css`
  as the source of truth.
- **G2 · Type scale tokens** `M` · all styles
  33 font sizes, including 0.65/0.67/0.68/0.7/0.72/0.76/0.78/0.8/0.82/0.84/
  0.85/0.86/0.88/0.9/0.92/0.94/0.95/0.96/0.98rem. Collapse to eight roles:
  display, h1, h2, h3, body-lg, body, small, micro.
- **G3 · Spacing on the 4px scale** `S` · all styles
  Keep 4/8/12/16/24/32/48/64; remove 5/6/7/9/11/13/14px one-offs. The layout
  will not move much, but future changes stop inventing values.
- **G4 · Three radii** `S` · all styles
  6 / 10 / 16 only. The map shell is 4px while its HUD panels are 8–10px, which
  reads as two different products.
- **G5 · Three elevations** `S` · `redesign-map-drawer.css`
  The HUD uses a bespoke double shadow; fold it into `--shadow-sm/md/lg`.
- **G6 · Metric row hierarchy** `S` · `ProgressStats.tsx`
  Labels at 0.67rem are effectively decoration. Move to 0.72–0.75rem, put the
  number and label on one baseline where space allows, and make "left" the hero
  number. On mobile, drop TIME into the top bar and keep FOUND / LEFT / WRONG.
- **G7 · Compact the header** `M` · `redesign-topbar-picker.css`
  Brand + a 700px-wide map trigger + mode switch uses 104px of height at
  1440px. A compact "World ▾" chip returns 40–60px to the map.
- **G8 · Aspect-aware map stage** `M` · `redesign-map-drawer.css`
  Mobile world mode wastes ~265px of vertical water. Let the shell follow the
  content aspect on portrait, or fill the space with a second inset
  (Americas / Africa–Asia) or the HUD.
- **G9 · Find prompt hierarchy** `S` · `redesign-workspace.css`
  Eyebrow "FIND", name at 1.35rem, country at 0.9rem. Local/native names are
  valuable but should not be the first thing scanned.
- **G10 · Use the empty water** `M` · layout
  Portrait countries leave wide margins on a landscape stage. Dock prompt,
  recent guesses, or a small "about this map" card into that space instead of
  floating over the country.
- **G11 · Align the floating HUDs** `S` · `redesign-*.css`
  Top HUD, bottom HUD, and map controls should share the same 16px inset and
  left/right edges. Today the top panel is 16px in, the bottom is 24px, and the
  controls are 12px.
- **G12 · Dark study map** `L` · tokens
  A dark theme is natural for a map quiz and makes found colours glow. Invert
  paper/ink, keep sea as the accent, and retune the seven found colours for
  dark surfaces.
- **G13 · Focus ring that belongs** `S` · `redesign-base.css`
  The global blue `#157fdb` ring clashes with the sea palette. Use a sea-dark
  ring plus a white offset halo, especially on map shapes.
- **G14 · Do not encode state with fill alone** `S` · `map.css`
  Add a 1.5px inner outline or a corner tick for found vs. revealed, so
  colour-blind users and low-quality screens still see the difference.
- **G15 · Perceived-performance loading** `S` · `App.tsx`
  "Loading map data..." in the notice bar is the only loading state. Use a
  skeleton map or an "unfolding the map" progress line, and keep the shell
  height reserved to avoid layout shift.
- **G16 · Icon labels on first hover** `S` · `MapControls.tsx`
  Five unlabeled icons is a memory test. Show a short label tooltip on hover
  and on first focus, then fall back to the title.

## H. Accessibility and keyboard

- **H1 · Announce results without noise** `S` · `NoticeBar.tsx`
  The live region is polite and shared; auto-commit can announce several times
  per second while typing. Announce only committed results and errors, not
  every intermediate match.
- **H2 · Tooltip parity** `S` · `QuizMap.tsx`
  Names must appear on focus for keyboard and screen-reader users, not only on
  `mousemove`.
- **H3 · Arrow-key navigation in both modes** `M` · `QuizMap.tsx`
  See B15; also keep a roving tabindex and announce the focused shape.
- **H4 · Find prompt as text, not just pixels** `S` · `FindPrompt.tsx`
  Add an `sr-only` sentence: "Find Kavadarci in North Macedonia. Use the arrow
  keys and Enter." The visual prompt already has the information; assistive
  tech should too.
- **H5 · Bump micro-labels** `S` · `progress.css`
  0.67rem (10.7px) is below comfortable reading, even with 5:1 contrast. 12px
  minimum for uppercase labels, 13px for body metadata.
- **H6 · Reduced motion for camera moves** `S` · `QuizMap.tsx`
  Zoom transitions and the reveal camera should be instant under
  `prefers-reduced-motion`; feedback must remain.
- **H7 · Timer fairness** `S` · `useQuizTimer.ts`
  Pause when the tab is hidden, or label the metric as elapsed real time.
- **H8 · Touch targets** `S` · `redesign-responsive.css`
  Map controls are 44px on mobile (good); review rows and session menu items
  are 36–38px. Raise interactive rows to 44px.
- **H9 · 200% zoom pass** `S` · QA
  At 200% browser zoom the floating HUDs can cover the whole map at 900px
  height. Test and allow the stage to grow instead of overlap.
- **H10 · Confirm dialog focus** `S` · verified
  Cancel is focused by default and Escape works; keep this pattern for the new
  undo toasts and the receipt card.

## I. Performance

- **I1 · Stop re-rendering on mousemove** `M` · `QuizMap.tsx`
  `showTooltip` sets React state for every pointer move on a found shape. Move
  to a ref + rAF style update, or only update when the tooltip content changes.
- **I2 · Keep hover state local** `M` · `App.tsx`, `QuizMap.tsx`
  `onHover` lifts `activeId` into App, which re-renders the workspace on every
  shape enter/leave. Visual hover can be pure CSS; reserve the lifted state for
  tooltips and review sync.
- **I3 · Dissolve country outlines once** `M` · build step
  Needed for B1 and D1; cache the merged path per country code rather than
  recomputing on reveal/glow.
- **I4 · Virtualise or paginate Review** `M` · `CompletedList.tsx`
  Rendering 120 rows is fine; rendering thousands after F2 will not be. Use a
  windowed list or "Show 100 more".
- **I5 · Prefetch the hovered scope's detail chunk** `S` · `useDetailGeometry.ts`
  In the picker, on row hover/focus, start the detail chunk fetch. Scope
  switching then feels instant.
- **I6 · Defer native-name fetches** `S` · `useNativeNames.ts`
  Start after first paint or on idle, and do not let the "Loading native
  names..." notice overwrite a fresh answer result.
- **I7 · Measure before optimising** `S` · QA
  Use a CPU profile on World mode while typing and hovering; the two state
  paths above are the likely hotspots, but confirm before refactoring.

## J. Signature and brand

- **J1 · The atlas receipt** `L` · new component
  The one screenshot-worthy moment: a paper card with the scope silhouette, a
  rubber-stamp "complete", stats set in Space Grotesk, and a share action.
  Reuse `--paper`, `--ink`, `--sea`; keep it dry, not carnival.
- **J2 · A real brand mark** `S` · `TopBar.tsx`, `index.html`
  The lucide globe is generic. Draw a small mark that combines a graticule
  quadrant with a pin, and use it as the favicon. It is the cheapest way to
  stop looking like a template.
- **J3 · Voice** `S` · copy
  "4,567 subdivisions across 251 countries" is already good. Extend that
  register: "Every border accounted for." on completion; "This one is smaller
  than its marker." on reveal of a tiny place; "Nothing left to name here." on
  an exhausted scope.
- **J4 · Loading as unfolding** `M` · `App.tsx`
  Replace the loading notice with a paper-unfold animation or a coastline
  drawing itself. It turns the one dead moment into brand.
- **J5 · Country stamp** `S` · `useCompletionEffects.ts`
  When a country completes inside a bigger map, stamp its name and flag in the
  corner of the glow, then fade. The glow is lovely but anonymous.
- **J6 · Share card silhouette** `M` · share card
  A small outline of the scope makes a result instantly recognisable in a
  timeline, and reinforces the map-first identity.
- **J7 · Resist** `S` · taste
  No custom cursor by default, no sound on by default, no parallax, no badge
  economy. One streak and one personal best are enough.

---

## If you only do ten

1. Fix the Vatican and Tuvalu geometry (they are visibly broken).
2. Fix auto-commit so spaced names never leave a fragment (A3).
3. Put feedback next to the input, with input state colours (A1, A2).
4. Add the result receipt and a reduced-motion version (D1, D3).
5. Progressive, country-first hints in Click mode (C1).
6. Country borders layer for World mode (B1).
7. Mobile: prompt above actions, and an aspect-aware map stage (C9, G8).
8. Progress rings in the map picker (E1).
9. Tooltip on focus and keyboard navigation in both modes (B4, B15, H2).
10. Tokenise colour and type, then delete the legacy palette (G1, G2).

## Suggested sequencing

**Wave 1 — correctness and feel (1–2 days).** Geometry QA, A3, A1/A2, B1/B4,
C1/C2/C9, D3, G8, E4. These are the changes a returning player will notice
immediately.

**Wave 2 — system and loop (3–5 days).** G1–G5, D1/D2/D5/D8, E1/E5, F1/F2/F3,
A4/A6, C5, H1–H3, I1/I2.

**Wave 3 — bets.** Daily seeded map (E9), practice-from-review (F6), dark
study map (G12), picker previews (E2), custom brand mark and share card (J1/J2).

## Guardrails

- Keep the answer input immediately above the map (AGENTS product direction).
- Do not squeeze button labels on tablet/mobile; icon-only is allowed only when
  there is a visible or announced label.
- Keep tiny places geographically honest: prefer markers, insets, and hint
  ladders over deleting them or enlarging their geometry.
- Avoid US-specific copy in generic UI.
- Any list or count change that touches `playable-levels.json` must update the
  ledger in the same commit.
