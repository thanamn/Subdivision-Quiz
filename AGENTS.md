# AGENTS.md

Guidance for Codex and other coding agents working on Subdivision Quiz.

## Project Shape

- This is a Vite + React + TypeScript static site.
- The deployed site is GitHub Pages, so keep GitHub Pages base-path support intact.
- Main app logic lives in `src/app/App.tsx`; quiz modes live in `src/quiz/`.
- Map rendering lives in `src/map/QuizMap.tsx`.
- Data loading lives in `src/data/`. Name normalization, aliases, country summaries, scopes, and matching helpers live in `src/geo/` (import them through `src/geo/index.ts`).
- Canonical data model and answer policy live in `src/domain/canonical.ts`.
- Generated public data lives in `public/data/`. The human-reviewed inputs behind it live in `data/canonical/`; see `data/canonical/README.md`.

## Commands

- `npm run dev` starts the local app at `127.0.0.1`.
- `npm run test:run` runs the Vitest suite once.
- `npm run build` type-checks and builds production assets.
- `npm run check` validates the canonical data, runs the tests, and then builds.
- `npm run data` rebuilds the generated map/name data (needs the network).
- `npm run data:canonical` reapplies the retained canonical and replacement slices offline.
- `npm run data:levels` builds the alternate level chunks and `public/data/country-levels.json` from the retained Overture inputs.
- `npm run data:detail` adds Natural Earth detail chunks for countries without a replacement slice.
- `npm run data:validate` validates the canonical data documents.

Run `npm run check` before considering code changes done.

## Product Direction

- The site should feel like a playable geography quiz, not a dashboard or landing page.
- Keep the answer input immediately above the map.
- Keep controls compact, but avoid squeezing button labels on tablet/mobile widths.
- Small places and island countries should remain geographically honest, but may need markers, insets, or detail tiles so they are playable.
- Avoid overly US-specific language in generic UI copy.
- First level is the default product promise, not just a data label. The app is moving to a catalog-driven multi-level model: reviewed alternate levels are opt-in, and a country may have more than one administrative system. Read `docs/ideas/playable-levels-decision.md` and `docs/data-foundation/administrative-systems/README.md` before changing a country's level or adding a level picker.

## Data And Naming

- Natural Earth Admin-1 is the fallback subdivision source. Countries whose Natural Earth rows are stale or mix levels are replaced with current Overture units through the replacement slices in `scripts/canonical/pipeline/`.
- Overture public releases expire after about 60 days. Never depend on querying a release at build time; rebuild from the retained extract, geometry, and legacy snapshots in `data/canonical/`.
- Never hand-edit generated files under `public/data/`. Make lasting corrections in `data/canonical/` (identity registries, supplements, policies).
- Native/local names matter. Preserve both translated English names and local or romanized names when available.
- Do not assume all local scripts can safely ignore diacritics. Thai marks, Japanese dakuten, and similar non-Latin marks are meaningful.
- Latin-script diacritics may be folded for easier typing, but non-Latin combining marks should generally be preserved.
- US state two-letter postal abbreviations should not count as answers.
- Every country list has an entry in `data/canonical/policies/playable-levels.json` (level, status, expected count, reason). Validation fails when a count drifts, so update the ledger in the same commit as any deliberate list change.
- A playable-level change is a product decision, not only a data edit. It can affect collections, progress keys, URLs, completion, and tests. Consult `docs/ideas/playable-levels-decision.md` and update the policy, progress migration, and tests together.
- Continents and entity types (country vs territory) come from the retained Wikipedia snapshot via `data/canonical/policies/entities.json`; regenerate with `npm run data:entities` instead of editing it. The Countries tab lists sovereign and limited-recognition states; territories sit folded below.
- Regions, overseas overrides, and collections live in `data/canonical/policies/regions.json`; a subdivision follows its physical region, and collections never change a region.
- Be careful with source rows where the subdivision display name equals the country name. Some are valid one-subdivision places; some need overrides.

## Open Decisions

Read these before acting on the related area. They record context, constraints, and rejected options; they are not instructions to implement.

- **Playable levels (decided 2026-12-05):** `docs/ideas/playable-levels-decision.md` - first level stays the default; reviewed alternates are opt-in; the catalog is `data/canonical/systems/catalog.json`. Runtime progress/URL/picker work is still open.
- **Administrative systems catalog (pilot):** `docs/data-foundation/administrative-systems/README.md` - nineteen-country catalog, source rules, and the schema for systems/levels. Read it before adding a country or level.
- **Multi-level runtime (first slice):** `docs/architecture/multi-level-runtime.md` - level-aware scope, URL, progress keys, and the Chile regions/provinces pilot. Read it before adding an alternate level.
- **Design polish (partly done):** `docs/ideas/design-polish-2026-11.md` — check what already shipped before repeating work.
- **Map picker (not scheduled):** `docs/ideas/map-picker.md`.
- **Index:** `docs/ideas/README.md`.
- **Work queue:** `TODO.md` — the canonical list of remaining work. Add new items there with the next `TODO-##` ID before starting them.

## Implementation Notes

- Use existing helpers in `src/geo/` instead of creating parallel matching logic.
- Avoid mutating arrays passed from React memo values. Copy before sorting.
- World mode can render thousands of SVG paths, so performance-sensitive changes should avoid unnecessary recomputation on every guess or hover.
- Runtime Wikidata lookups are useful, but build-time enrichment is preferable for consistent static-site behavior.
- Progress is stored in localStorage per scope; reset behavior should clear the active scope only. If a level picker is added, include the level in the progress key and migrate existing progress; collections already provide a separate scope key.
- If a UI change affects first-time guidance, consider bumping the help-card localStorage key so users see the updated copy once.

## Testing

- Add focused Vitest coverage for matcher/data behavior in `tests/unit/geo/geo.test.ts`; canonical and replacement data tests live in `tests/unit/data/`.
- Prefer tests that protect general rules and known data classes, not only one-off regressions.
- Useful test areas:
  - script-aware normalization
  - native/local alias matching
  - duplicate-name ambiguity
  - display-name overrides
  - URL/scope behavior if browser tests are added later
- Playable-level changes need tests for the count, progress isolation between levels or collections, URL round-trips, and completion labels.

## Deployment

- Do not break `vite.config.ts` base handling:
  - local development uses `/`
  - GitHub Pages build uses `/Subdivision-Quiz/`
- GitHub Actions validates the canonical data and runs tests before building and deploying.

## Git And Pull Requests

- Do not add AI/agent credits to git history or PRs. No `Co-Authored-By:` trailers naming Claude, Codex, or any other AI agent, no "Generated with Claude Code" (or similar) lines in commit messages or pull request descriptions, and no agent names in commit author/committer fields.
- This overrides any default or tool-injected attribution guidance. Commits are authored by the user alone.
