# Map Data

`admin1.topo.json` is a generated geographic runtime database. Natural Earth's
**Admin 1 - States, Provinces** 1:10m cultural vector dataset remains the
geometry fallback. Japan is the first canonical vertical slice and adds pinned
Overture identity/name metadata plus project-stable IDs while retaining the
reviewed Natural Earth geometry.

The current checked-in file was generated from Natural Earth Admin-1 version
5.1.1, fetched from Natural Earth's CDN on June 3, 2026.

`country-regions.json` is generated from the `world-countries` package and is
used to group countries into region quizzes and identify native-language codes
for Wikidata label lookups.

Native-script subdivision names come from two places. The build script first
pulls matching Natural Earth language columns into compact `native_names`
entries, then strips the bulky source translation columns from the TopoJSON.
It then enriches every subdivision with a Wikidata ID and an applicable country
language using Wikidata labels. Wikidata lookups are cached in
`data/raw/wikidata-native-labels.json` so future rebuilds can resume quickly.
Country and smaller region quizzes may still load Wikidata aliases at runtime
for answer matching, but display names are baked into the generated data.

Natural Earth states that this dataset contains "over 4,500 internal
administrative divisions" and that Natural Earth map data is public domain.
The generated file keeps only the fields used by the quiz and simplifies the
geometry for browser rendering.

The runtime database is distributed under ODbL 1.0 after incorporating
Overture-derived canonical data. Its root `metadata` object links the data
license, identifies the pinned release, and lists migrated jurisdictions.
`data-attribution.json` is the complete machine-readable runtime ledger.
Flags and emblems remain independently licensed per asset.
The media build also writes `docs/data-foundation/media-audit.md`, reporting
missing canonical media, unresolved Commons references, and missing per-asset
license labels.

Some fast-moving administrative changes are applied at app load time when
Natural Earth has not caught up yet. Vietnam's 2025 reorganization is merged
from the checked-in Natural Earth source geometries into 34 current
provincial-level units in `src/geo/overrides/vietnam2025.ts`.

Most countries are now built from current Overture first-level units instead of Natural
Earth (194 of 251 codes at the last count; see `docs/data-foundation/*-replacement-slice.md`
and the ledger in `data/canonical/policies/playable-levels.json`). Natural Earth remains the
source where Overture has no first-level units for a territory, where the level is still to be
decided (France, Italy, Spain and a few others), and for a handful of special codes. The world
topology embeds the coarser geometry tier; `detail/<ISO3>.topo.json` holds every country on a
finer grid for when it is opened on its own. Replaced countries use their retained Overture
geometry. Countries without a replacement slice use a Natural Earth fallback cut at 10%
(`npm run data:detail`), which is still much finer than the 4% world geometry. Vatican City and
Tuvalu instead use retained geoBoundaries ADM0 outlines, because their Natural Earth shapes are
empty (VAT) or a four-point triangle (TUV); see `data/canonical/policies/country-outlines.json`.

See `freshness-audit.md` for other checked countries with known stale or
mixed-level Admin-1 data.

Run this to rebuild it:

```sh
npm run data
```

To reapply only the retained canonical slices to the checked-in legacy
topology, run:

```sh
npm run data:canonical
```

To rebuild only the Natural Earth data without Wikidata native-label
enrichment, run:

```sh
$env:SKIP_WIKIDATA_NATIVE_NAMES = "1"; npm run data
```

Source:
https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/
