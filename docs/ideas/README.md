# Ideas and open decisions

The scheduled work queue lives in [`../../TODO.md`](../../TODO.md). This folder
is the unscheduled idea bank.

This folder holds product thinking that is not yet law. `AGENTS.md` points
here so a future agent can find the context before changing behaviour. When a
document's status changes, update it here and in the document itself.

| Document | Status | Last updated | What it covers |
| --- | --- | --- | --- |
| [`playable-levels-decision.md`](playable-levels-decision.md) | **Decided 2026-12-05; 12-country pilot catalog** | 2026-12-08 | Multi-level catalog, first level default, alternates opt-in; the old options and 28 issues remain as context |
| [`design-polish-2026-11.md`](design-polish-2026-11.md) | Partly implemented | 2026-11-30 | Visual system, microinteractions, completion, review, share, accessibility, performance |
| [`map-picker.md`](map-picker.md) | Not scheduled | 2026-11-08 | Map previews and picking a scope on the map |

## What already shipped from the design bank

- Inline guess feedback in a fixed-height notice row, with no map re-fit while
  typing, and the no-mid-word commit rule (A1–A3)
- Completion receipt with share/review/replay (D1, D3)
- Dissolved country borders (B1)
- Country-first Click hints and visible hint text (C1)
- Atoll marker for Tuvalu (B11)
- Mobile target-before-controls (C9)
- History-aware Back navigation (E4)
- Geometry and level wording for the two outline fallbacks
- A detail chunk for every country (Overture for replacements, Natural Earth
  fallback at 10% for the rest)
- Review search, Found/Revealed filters, and page-through instead of a 48-item cap
- Practice-missed sessions with an exit control; they pause the map timer, use
  their own stats, and never offer a whole-map reset on completion
- A 1200×675 shareable result image with the scope silhouette
- Picker progress rings per country, region, and collection
- A persisted dark study theme

## How to use this folder

- Read the relevant document before implementing an idea; it may already list
  the trade-offs and the tests that need updating.
- If a decision is made, record it in the document's changelog and change the
  status here. Do not leave an adopted decision looking "open".
- If an idea is rejected, say so and why. Rejected ideas are useful context.
- Keep the issue ledger IDs stable (`PL-01`, etc.) so commits and PRs can refer
  to them.
