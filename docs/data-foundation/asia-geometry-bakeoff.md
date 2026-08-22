# Asia Overture geometry bake-off

This is a non-production experiment generated from pinned Overture Divisions
release `2026-08-19.0`. It compares the current Natural Earth map with
three aggressively simplified versions of one selected Overture geometry per
first-level region candidate. No bake-off geometry is loaded by the quiz.

## Scope and coverage

| Check | Result |
| --- | ---: |
| Quiz catalog country/special codes | 58 |
| Standard country codes queried from Overture | 50 |
| Countries returning Overture regions | 49 |
| Queried countries returning no Overture regions | 1 |
| Catalog codes without a standard country mapping | 8 |

Catalog codes not expressible through the standard Overture country filter:
`CYN`, `ESB`, `IOA`, `KAB`, `KAS`, `PGA`, `PSX`, `WSB`. They remain visible in the Natural Earth baseline where the
current source has geometry. Their treatment is a jurisdiction-policy decision,
not something the importer may silently infer.

Standard country codes queried but returning no Overture `region` geometry:
`PS`.

## Raw source

| Check | Result |
| --- | ---: |
| Selected Overture first-level region candidates | 989 |
| Raw coordinate vertices | 6,934,307 |
| Raw WKB geometry | 105.98 MiB |
| Temporary GeoJSON | 185.50 MiB |
| Temporary GeoJSON, gzip | 50.99 MiB |
| Smallest selected geometry | 6 vertices |
| Largest selected geometry | 116,258 vertices |
| Land-only selections | 298 |
| Combined land/territorial fallbacks | 691 |

The raw GeoJSON is deliberately temporary and is not committed. Selection
prefers a land-only area and falls back to a combined land-and-territorial area
when the release does not provide a separate land polygon.

## Generated candidates

| Candidate | Features | Rendered vertices | vs current | Raw vertices retained | Decoded file | Gzip | Median Node SVG path build | Unrepaired intersections |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| natural-earth-current | 1118 | 22,386 | 1.0× | — | 392.9 KiB | 106.0 KiB | 22.822 ms | — |
| overture-detail | 989 | 137,234 | 6.1× | 1.98% | 1.16 MiB | 435.2 KiB | 254.917 ms | 18 |
| overture-balanced | 989 | 72,747 | 3.2× | 1.05% | 772.5 KiB | 285.3 KiB | 140.546 ms | 14 |
| overture-compact | 989 | 40,168 | 1.8× | 0.58% | 560.1 KiB | 204.8 KiB | 72.885 ms | 14 |

These timings are comparative microbenchmarks over 30 warm iterations, not user
latency measurements. Open `benchmarks/geometry-bakeoff/asia/index.html`
through Vite for the four-panel visual and browser measurements.

## Visual finding

This regional view measures aggregate browser and transfer cost while making
coverage differences visible. The Natural Earth panel includes the quiz's
special geographic codes; the Overture panels select `region` records through
50 standard country codes. Different feature counts
therefore expose source and jurisdiction-policy differences rather than a
simplification failure. Zoom before judging coastlines: detail that is invisible
at the full-Asia extent can still materially affect country-level play.

## Initial decision boundary

- Raw Overture is not a runtime candidate.
- Overture tiers must retain every selected Overture region; the Natural Earth count is allowed to differ and is reported.
- Natural Earth remains production geometry until island retention, borders,
  file size, browser rendering, and interaction feedback have been reviewed.
- A selected Overture tier would still be emitted as project-owned TopoJSON;
  the browser would never read GeoParquet or raw source GeoJSON.

## Rebuild

Run `npm run overture:geometry-bakeoff:asia`. The command queries only the configured Asia region
records from the pinned release, uses a temporary raw file,
and overwrites only the non-production assets in
`benchmarks/geometry-bakeoff/asia/assets/` plus this report. Overture's public
release retention is finite, so the checked-in candidates and measurements are
also the retained review artifact; rebuilding later may require an archived
copy of the pinned source release.
