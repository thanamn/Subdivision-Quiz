# Canonical data foundation

This directory is the human-reviewed input surface for the future modular data
pipeline. Files under `public/data/` remain generated runtime outputs and must
not be edited to make a lasting correction.

## Layout

- `schema/foundation.schema.json` defines canonical records, typed names,
  jurisdiction policies, editorial decisions, media metadata, the source
  ledger, and the pinned Overture release.
- `overture-release.json` pins the proof of concept to `2026-08-19.0` and
  records the STAC/release-calendar schema inconsistency.
- `sources.json` is the machine-readable data and licensing ledger.
- `policies/jurisdictions.json` chooses playable levels and keeps sovereign,
  administrative, geographic, collection, and perspective policy separate.
- `policies/replacements.json` lists the countries whose Natural Earth rows are
  replaced by current Overture units and the retained inputs each is built from.
- `policies/country-outlines.json` lists the few single-unit countries whose
  Natural Earth shape is empty or degenerates into a triangle at world scale
  (Vatican City, Tuvalu). Their retained ADM0 outline lives under
  `geometry/country-outlines/` with its source, license, and retrieval date, and
  the build uses it for both the world marker and the country-scope chunk.
- `npm run data:detail` fills in the remaining country-scope chunks from the
  retained Natural Earth shapefile at 10% simplification. It runs after
  `npm run data:canonical`, which preserves those chunk registrations.
- `policies/regions.json` defines the quiz regions, the subdivisions that follow
  their physical region instead of their country's, and the political
  collections.
- `wikipedia/continents.json` retains Wikipedia's continent lists at pinned
  revisions (`npm run data:wikipedia`, needs the network). `policies/entities.json`
  is derived from it offline (`npm run data:entities`): what each runtime code is
  (sovereign, limited-recognition, territory, other) and its continent. Validation
  fails when the table drifts from the snapshot. The UN geoscheme only fills codes
  Wikipedia does not list, and subdivisions that sit far from their country follow
  the overrides in `policies/regions.json`.
- `policies/playable-levels.json` is the per-country ledger of the level each
  list uses, its status, and its expected count. Validation fails when a list's
  count drifts from its entry, so change the ledger in the same commit as a
  deliberate list change.
- `policies/level-chunks.json` lists the countries whose alternate levels are
  built as lazy runtime chunks. `npm run data:levels` reads the retained extract
  and geometry and writes `public/data/country-levels.json` plus
  `public/data/levels/<ISO3>.<level>.topo.json`. See
  `docs/architecture/multi-level-runtime.md`.
- `systems/` is the administrative-systems catalog for the multi-level model.
  `catalog.json` currently covers nineteen countries: France, the United Kingdom,
  Bosnia and Herzegovina, India, Japan, Germany, Spain, Italy, the Philippines,
  Chile, Tanzania, Tuvalu, Russia, Nigeria, Indonesia, Mexico, Canada, Australia,
  and Singapore. It records systems, levels, relationships, source revisions,
  and geometry availability; it is not runtime data. See
  `docs/data-foundation/administrative-systems/README.md`.
- `editorial/overlays.json` stores additions, field/name/media overrides,
  exclusions, merges, and splits. Every decision requires review metadata.
- `media.json` is the manual flag/emblem/coat-of-arms ledger. Assets retain
  their own licenses rather than inheriting the geographic database license.
- `bakeoff/` contains the bounded representative-jurisdiction query config and
  its pinned Overture review extract. It is source evidence, not runtime data.
- `records/` contains reviewed production canonical records. Japan is the first
  vertical slice; its stable project IDs do not depend on Overture record life.
- `identities/` is the project-owned ID registry. Importers crosswalk into it
  and fail for review when upstream identifiers split, merge, or disappear.
- `examples/` contains validation examples only. They are not production data.

## Precedence

```text
explicit project editorial decision
  > jurisdiction policy
  > preferred authoritative enrichment
  > Overture candidate value
  > legacy fallback
```

Equal-precedence disagreements are validation/review conflicts. A source refresh
must reapply overlays by stable project ID and external cross-reference; it must
not replace project IDs or silently discard manual decisions.

## Validation

Run:

```sh
npm run data:validate
```

`npm run check` includes this command before the Vitest and production build
steps. Validation covers JSON Schema structure plus cross-document source IDs,
duplicate IDs, typed-name semantics, overlay action requirements, the explicit
release pin, local media references, region overrides, the playable-level
ledger against the lists the app serves, and the administrative-systems catalog
(`data/canonical/systems/catalog.json`).

Remote media availability is intentionally not required for an offline build.
The later enrichment/report phase will perform network-aware broken-reference
and missing-media audits.

To refresh the explicitly pinned Overture review extract and its readable diff,
install the isolated Python requirement and run:

```sh
python -m pip install -r scripts/overture/requirements.txt
npm run overture:bakeoff
```

On Windows, `py -m pip ...` is also supported. The npm runner selects `py` or
`python` without silently changing the configured release.

## Production vertical slices

Run `npm run data:canonical` to rebuild reviewed canonical records and project
them into the already-generated runtime topology. The stage currently migrates
Japan identity and typed names while retaining Natural Earth geometry and
legacy runtime IDs. It fails if counts, crosswalks, prompts, accepted answers,
runtime IDs, or topology arcs change unexpectedly.

The complete `npm run data` sequence builds the legacy fallback first, applies
the canonical slices second, builds the alternate level chunks, then builds
independently licensed media metadata.

## Replacement slices and re-pinning

Countries whose Natural Earth rows are out of date are replaced by current units.
Their policy (expected counts, languages, display rules and the reason) lives in
`policies/replacements.json`, which is validated against the schema; edit that
file rather than code. Each country is built only from retained inputs: the
reviewed extract, a geometry snapshot per tier, the legacy Natural Earth rows
being replaced, an identity registry, and an optional editorial supplement.

Overture keeps public releases for roughly 60 days, so a pinned release stops
being queryable. Moving to a newer release is an explicit step:

```sh
# 1. add data/canonical/releases/<id>.json and an extract config for it, then
#    point policies/replacements.json at them
# 2. retain the Natural Earth rows before replacing them (once per new country)
npm run data:snapshot -- --country <ISO3>
# 3. refresh the extract and geometry from the pinned release
npm run overture:replacements
# 4. rebuild offline and validate
npm run data:canonical && npm run check
```

Two geometry tiers are used. The world topology embeds `worldGeometryTier`
(balanced, 1%) on the shared coarse grid, where a country is small. Records and the
per-country chunks in `public/data/detail/` use `geometryTier` (detail, 2%) on a grid as
fine as the retained snapshot; the app swaps a chunk in when a country is opened on its
own. `GEOMETRY_TIER` and `WORLD_GEOMETRY_TIER` override the tiers for a comparison.

Adding countries (a batch at a time, one Overture query and one area scan per batch):

```sh
npm run data:snapshot -- --country <ISO3>            # keep the Natural Earth rows being replaced
npm run data:countries -- --phase config --codes AAA,BBB [--pair AAA=county/2]
python scripts/overture/import_bakeoff.py --config <config> --release <release>   --output <extract> --only <slug,slug>              # incremental: merges into the extract
python scripts/overture/extract_replacement_geometry.py --config <config> --release <release>   --extract <extract> --tier detail,balanced --only <slug,slug>
npm run data:countries -- --phase jobs --codes AAA,BBB     # policy jobs from the extract
npm run data:identities -- --missing                       # propose project IDs; review retired rows
npm run data:countries -- --phase ledger --codes AAA,BBB   # record it in the ledger
npm run data:canonical && npm run check
```

The playable level defaults to Overture's first level (region, admin level 1). Disputed or
separately listed areas go in `excludeWikidataIds`, areas without an ISO code can be dropped
with `requireRegionCode`, and countries whose first level is a different level take `--pair`.
Use a Python that has DuckDB (`python`, not necessarily `py`).

The current replacement release is `2026-10-21.0` (schema v2.0.0). Japan and Mexico
still cite the original `2026-08-19.0` pin, which remains valid because its
extract is retained.

### Retained ahead of migration

The extract and both geometry tiers also retain nine countries that have no
replacement job yet, so the next migration can be built offline after the
public release window closes:

- France, Italy, Spain, Belgium, Sri Lanka, Malawi, Burkina Faso and Guinea keep
  both their official first level (region, admin level 1) and the finer level
  their pending quiz list uses (county, admin level 2).
- Azerbaijan keeps its 80 first-level rows; the overlapping administrative city
  units still need hand curation before migration.

Retention is source evidence, not a promise that the migration will use every
row. Unit counts in the retained extract can differ from the current quiz list:
Malawi's county level has 82 rows against 28 districts, Italy has 109 counties
against 110 provinces, and France has 13 Overture regions against the 18-region
official count (the overseas regions are modelled separately). Resolve those in
the migration jobs and the playable-level ledger, not by editing the extract.
