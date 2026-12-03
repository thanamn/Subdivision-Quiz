# Data and user flows

**Last updated:** 2026-11-30
**Purpose:** a map of how data becomes a quiz, and how a player moves through it.
Use this before changing loading, progress, practice, or completion behaviour.

---

## 1. High-level data flow

```mermaid
flowchart LR
  A[data/canonical<br/>reviewed inputs] --> B[npm run data]
  R[data/raw<br/>Natural Earth + caches] --> B
  B --> C[public/data<br/>admin1.topo.json<br/>country-regions.json<br/>detail/*.topo.json<br/>subdivision-media.json]
  C --> D[Runtime loaders]
  D --> E[Derived state]
  E --> F[Quiz modes + map]
  F --> G[localStorage<br/>progress, elapsed, prefs]
  G --> E
  F --> H[Review / practice / completion / share]
```

### Build stage

| Step | Command | Input | Output |
| --- | --- | --- | --- |
| World topology | `node scripts/build-data.mjs` | `data/raw/ne_admin1`, Wikidata name cache | `admin1.topo.json`, `country-regions.json` |
| Canonical slices | `npm run data:canonical` | `data/canonical`, retained Overture extracts/geometry | replacement records, outline chunks, updated world topology + `detailChunks` index |
| Fallback chunks | `npm run data:detail` | `admin1.topo.json`, Natural Earth shapefile | `detail/<ISO3>.topo.json` for countries without an Overture slice |
| Media | `node scripts/build-subdivision-media.mjs` | retained Wikimedia metadata | `subdivision-media.json` |
| Validation | `npm run data:validate` | canonical docs + runtime files | count drift, chunk coverage, source/licence checks |

`npm run data` runs world → canonical → detail → media. The canonical build
preserves fallback chunk registrations so `data:canonical` can run alone.

### Runtime load stage

| Loader | When | File | What it adds |
| --- | --- | --- | --- |
| `useSubdivisionData` | once at startup | `admin1.topo.json`, `country-regions.json` | decoded features, IDs, aliases, colours, `detailChunks` index |
| `useDetailGeometry` | country scope only, once per chunk | `detail/<ISO3>.topo.json` | finer geometry merged by feature ID; a failed fetch keeps the coarse shape |
| `useNativeNames` | non-world scope, under the feature limit | Wikidata API fallback | native names merged by QID, only when build data lacks them |
| `useSubdivisionMedia` | find mode, or once a guess/reveal exists | `subdivision-media.json` | flags/emblems for prompts and lists |

### Derived state (App)

1. `countries`, `regions`, `collections` summaries from all features.
2. `scopedFeatures` = `featureInScope(scope)`.
3. `activeFeatures` = native-name merge, then practice filter.
4. `activeNameIndex` = accepted names for the active list.
5. `currentProgressKey` = `progressStorageKey(scopeKey, quizMode)`.
6. `completedIds` = `guessed` (Type) or `guessed ∪ revealed` (Click).
7. `completedActiveCount`, `total`, `missingCount`, `percent`, `complete`.
8. Practice overlays: `practiceIds`, `practiceBaseline`, separate timer.

### Persistence

- Progress: `subdivision-quiz:progress:<scope>` (Type) or `find-progress` (Click),
  storing accepted IDs/revealed IDs/stats.
- Elapsed: `<progressKey>:elapsed`, saved beside progress.
- Preferences: last scope, quiz mode, match mode, theme, spelling help,
  tutorial dismissal.
- URL: scope + mode, kept in step with history (`pushState` for changes).
- Cross-tab: a `storage` event for the active progress key reloads that scope and
  keeps the other tab from being silently overwritten.
- Elapsed time pauses while the tab is hidden and resumes on return.

---

## 2. User flows

### First load

```text
open URL → parse scope/mode → fetch topology + country regions
  → loading notice → decode features → restore progress for scope+mode
  → show tutorial if first time → focus answer input on desktop
```

Failure: the map shows an error panel with **Try again**; media/native-name
failures degrade silently or through the notice bar.

### Choose a map

```text
Map trigger → Countries / Regions / Collections
  → search, keyboard ↑↓, Enter
  → territories folded until searched/selected
  → progress ring from that scope's own saved progress
  → choose → new scope → reset session state → restore that scope's progress
```

### Type round

```text
type → normalize → exact accepted-name lookup
  → preview "Press Enter to add …" plus its flag in the fixed-height notice row
  → Enter → unique match: add; several: choose; none: miss
     (Spelling help, off by default, can suggest close names)
  → add: update guessed, recent, timer, notice, map colour, progress
```

Ambiguity and already-found answers are resolved in the input area; the notice
bar keeps ambient status.

### Click round

```text
enter scope → choose random unfinished target (skip deferred)
  → prompt shows name/local names
  → Hint 1 names the country; Hint 2/3 tighten the outline
  → click a shape → correct: found; wrong: stats + flash + notice
  → Skip defers; Show answer reveals and zooms
  → completion when every active unit is completed/revealed
```

### Review

```text
Review → full active list (sorted country/name)
  → search, Found/Revealed filter (Click), page through 80 at a time
  → hover/focus highlights; click locates and zooms the map
  → Practice N missed → practice session
```

### Practice

```text
Practice missed → snapshot normal timer/stats
  → active features = unfinished units only
  → separate practice timer and stat deltas
  → completion card offers Exit practice (not Play again)
  → exit restores the normal timer and full map
```

### Completion and share

```text
last unit completed (not restored from storage)
  → confetti + country glow (unless practice)
  → result card: percent, time, found, hints
  → Share → 1200×675 PNG with scope silhouette
     (native share sheet, or download)
  → Review / Play again / Close
```

### Return, Back, theme

- Reload restores progress and elapsed time; no welcome-back card yet.
- Hidden tabs pause the clock; progress written in another tab refreshes the
  active scope.
- Back/forward follows `?country=`, `?region=`, `?collection=`, `?scope=`, `?mode=`.
- Theme persists; defaults to the system preference on first visit.

---

## 3. Invariants and failure paths

- **Scope identity** drives progress, counts, rings, and URL. Changing scope
  resets session state and reloads progress.
- **Quiz mode** is part of the progress key; Type and Click progress are separate.
- **Practice** uses the normal progress key, so practice answers count toward the
  map. Its timer/stats are separate and the normal timer is paused.
- **Suggestion feedback** replaces the notice text instead of adding a row. The
  type HUD's notice row has a fixed height, so typing never re-fits the map.
  When media is available, the row also shows the subdivision flag or emblem.
- **Spelling help** is a persisted option, off by default. When off, a miss is
  just “No exact match”; when on, it suggests close accepted names.
- **Timer** excludes time spent in a hidden tab and pauses during practice.
- **Progress** is last-writer-wins across tabs, but the other tab now reloads
  the active scope instead of continuing from stale in-memory state.
- **A failed detail chunk** leaves the coarse world geometry in place. There is
  no visible retry yet.
- **Media and native-name failures** degrade rather than block.
- **Two tabs** can overwrite each other's progress; storage is last-writer-wins.

---

## 4. Improvement found and made

### Practice behaved like the whole map

The flow map exposed three coupled problems:

1. Practice used the normal elapsed timer, so the practice card reported time
   from the whole map.
2. Practice hints/wrong clicks were cumulative, so the card reported stats from
   the normal run as well.
3. **Play again on a completed practice session called the normal restart flow**,
   which offers to reset the whole map's progress.

Fixed on 2026-11-30:

- Practice now has its own timer, and the normal timer is paused while practising
  (its elapsed value is restored on exit).
- Find stats are shown as a delta from the practice baseline.
- A completed practice session offers **Exit practice**, not **Play again**.
- Share text/image use the practice time and stat deltas.

Tests cover the completion-card action and the existing practice flow.

### Suggestion feedback no longer moves the map

The inline feedback line grew the floating HUD by about 24px, which made the
map projection re-fit on every keystroke. The feedback now replaces the notice
text in its existing row, and that row has a fixed height on desktop and mobile.
Measured in the browser: the map shell, HUD and notice geometry are identical
before and while a suggestion is shown.

---

## 5. Other opportunities (not done)

| Area | Observation | Why it matters |
| --- | --- | --- |
| Detail chunks | A failed chunk silently keeps the coarse shape. | Users cannot tell whether the map is as detailed as intended; a retry/notice would help. |
| Initial load | One 5.8 MB topology fetch blocks the first map. | Slower connections wait with only the notice bar. Splitting or streaming would improve first paint. |
| Progress rings | Rings show only that scope's own progress, not World progress. | A country can look empty in the picker while its units are coloured in World. It is correct but needs a hint in the UI. |
| Practice URL | Practice is session-only and not in the URL. | Reloading exits practice without warning. |
| Review | Full list is filtered/sorted on open. | Fine at 4,567 units; becomes relevant if lists get larger. |
| Native names | A late native-name load can overwrite an answer notice. | Small feedback race. |
| Share card | Always light, regardless of theme. | Intentional paper look; worth documenting as a brand choice. |
