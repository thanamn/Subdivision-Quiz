# Japan Overture geometry bake-off

This is a non-production experiment generated from pinned Overture Divisions
release `2026-08-19.0`. It compares the current Natural Earth map with
three aggressively simplified versions of one selected Overture geometry per
prefecture. No bake-off geometry is loaded by the quiz.

## Raw source

| Check | Result |
| --- | ---: |
| Selected prefectures | 47 |
| Raw coordinate vertices | 620,987 |
| Raw WKB geometry | 9.49 MiB |
| Temporary GeoJSON | 16.22 MiB |
| Temporary GeoJSON, gzip | 3.99 MiB |
| Smallest prefecture geometry | 836 vertices |
| Largest prefecture geometry | 36,137 vertices |
| Land-only selections | 39 |
| Combined land/territorial fallbacks | 8 |

The raw GeoJSON is deliberately temporary and is not committed. Selection
prefers a land-only area and falls back to a combined land-and-territorial area
when the release does not provide a separate land polygon.

## Generated candidates

| Candidate | Features | Rendered vertices | vs current | Raw vertices retained | Decoded file | Gzip | Median Node SVG path build |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| natural-earth-current | 47 | 731 | 1.0× | — | 15.0 KiB | 4.7 KiB | 0.832 ms |
| overture-detail | 47 | 9,063 | 12.4× | 1.46% | 91.1 KiB | 36.2 KiB | 7.163 ms |
| overture-balanced | 47 | 4,727 | 6.5× | 0.76% | 54.5 KiB | 22.3 KiB | 2.837 ms |
| overture-compact | 47 | 2,478 | 3.4× | 0.40% | 34.9 KiB | 14.6 KiB | 1.335 ms |

These timings are comparative microbenchmarks over 30 warm iterations, not user
latency measurements. Open `benchmarks/geometry-bakeoff/japan/index.html`
through Vite for the four-panel visual and browser measurements.

## Visual finding

At the full-country quiz scale, the 1% balanced tier retains the substantially
richer coastline and island chain visible in the 2% detail tier, while cutting
the detail tier's rendered vertices and gzip size almost in half. The 0.5%
compact tier is still much richer than the current map but removes more small
island detail. The balanced tier is therefore the leading candidate for a
runtime experiment, not an approved production replacement. Overture also
retains more remote islands, expanding the fitted extent and making the main
islands slightly smaller; a production trial must assess insets, markers, or
framing so geographic honesty does not reduce playability.

## Initial decision boundary

- Raw Overture is not a runtime candidate.
- Every candidate must keep 47 separately playable prefectures.
- Natural Earth remains production geometry until island retention, borders,
  file size, browser rendering, and interaction feedback have been reviewed.
- A selected Overture tier would still be emitted as project-owned TopoJSON;
  the browser would never read GeoParquet or raw source GeoJSON.

## Rebuild

Run `npm run overture:geometry-bakeoff`. The command queries only Japan's 47
first-level area records from the pinned release, uses a temporary raw file,
and overwrites only the non-production assets in
`benchmarks/geometry-bakeoff/japan/assets/` plus this report. Overture's public
release retention is finite, so the checked-in candidates and measurements are
also the retained review artifact; rebuilding later may require an archived
copy of the pinned source release.
