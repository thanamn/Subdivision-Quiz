# Current data pipeline baseline

Captured on 2026-08-22 from commit `baafdd8` before the Overture foundation
work changed any production data.

## Runtime data flow

```text
Natural Earth Admin-1 ZIP
  -> scripts/build-data.mjs
     -> mapshaper field filtering + 4% simplification
     -> country/region lookup from world-countries plus embedded overrides
     -> Natural Earth local names
     -> cached Wikidata native-label enrichment
  -> public/data/admin1.topo.json
  -> src/geo/topology.ts
     -> display-name overrides
     -> Vietnam 2025 geometry merges
     -> untyped aliases and native-name compaction
     -> runtime SubdivisionFeature objects

Wikidata IDs in admin1.topo.json
  -> scripts/build-subdivision-media.mjs
     -> Wikidata flag/emblem claims
     -> Wikimedia Commons file metadata
  -> public/data/subdivision-media.json
```

`country-regions.json` is independently generated from `world-countries` and
embedded overrides. It currently carries both geographic grouping and language
selection responsibilities. The production browser always loads the complete
topology. Click mode can additionally load the complete media file.

## Baseline validation

`npm run check` passed before implementation:

- 7 Vitest files and 72 tests passed.
- TypeScript and the Vite production build passed.
- The production JS bundle was 348.31 kB decoded / 112.74 kB gzip.

## Checked-in asset fingerprints

| File | Bytes | SHA-256 |
| --- | ---: | --- |
| `public/data/admin1.topo.json` | 2,879,722 | `d646b93ba2bf6fe3dba7cd16968f11e4052ebc72af2421075d3783ccbda4c7dc` |
| `public/data/country-regions.json` | 39,375 | `9d78d37054a1447a420489a9e96d317ac86c3762284f01f4d1ea7eff916cb146` |
| `public/data/subdivision-media.json` | 1,099,915 | `b1fb165e882d275c077a1461a7e9bc166e307c1026a0e1ceb3f164eb86083138` |

The TopoJSON contains 4,596 source geometries and 4,596 unique `adm1_code`
values. Runtime transformations yield 4,560 playable features. Vatican City is
the one retained feature without geometry.

## Representative Natural Earth source counts

These are raw TopoJSON counts, before runtime overrides.

| Natural Earth code | Raw count | Important interpretation |
| --- | ---: | --- |
| JPN | 47 | Prefectures; straightforward baseline. |
| USA | 51 | States plus District of Columbia; overseas dependencies use separate country codes. |
| FRA | 101 | Department-like level, not the 13 metropolitan first-level regions. |
| VNM | 63 | Stale source; runtime override replaces these with 34 2025 units. |
| IDN | 33 | Stale relative to Indonesia's current 38 provinces. |
| MEX | 33 | Requires review; current official first-level count is 32. |
| CYP | 5 | Does not align with the six-district Republic of Cyprus hierarchy. |
| PRI | 1 | Not a playable municipal hierarchy by itself. |
| PYF | 5 | Administrative subdivisions of French Polynesia. |
| NCL | 3 | Provinces of New Caledonia. |
| SGP | 5 | Community Development Council districts. |
| VAT | 1 | Display name equals country name and geometry is null. |

## Architectural constraints found

- `scripts/build-data.mjs` owns discovery, download, conversion, naming,
  enrichment, policy, and emission in one file. Its result is not an
  inspectable canonical database.
- Editorial decisions are TypeScript constants or runtime transformations.
  They are not source-licensed records and cannot report refresh conflicts.
- `aliases: string[]` loses language, semantic kind, provenance, validity, and
  explicit acceptance policy. `src/geo/nameIndex.ts` must infer codes from
  neighboring fields.
- Country ownership, geographic region, and quiz grouping are partially
  collapsed into one country-region lookup.
- Media is keyed by Wikidata ID, so synthetic merges and missing QIDs cannot be
  edited without changing generated logic or source data.
- Generated files under `public/data/` are currently the only durable assembled
  artifacts. They must remain outputs rather than become an editorial surface.

## Initial migration seam

The first Overture work lives beside this flow. It produces source candidates,
canonical/editorial validation, and review reports but does not change
`loadSubdivisionData`, the runtime topology, quiz behavior, or map rendering.
Production switching and chunking remain later, separately reviewable phases.
