# Overture representative bake-off

`config.json` is the human-readable query boundary. It selects nine cases and
only the `country`, `dependency`, and `region` subtypes needed for this review.

`overture-2026-08-19.0.json` is a compact derivative extract from Overture Maps
Divisions release `2026-08-19.0`, licensed under ODbL 1.0. Attribute Overture
Maps Foundation and applicable source contributors. See the project source
ledger and [Overture attribution guidance](https://docs.overturemaps.org/attribution/).

The extract deliberately stores no raw global dataset. It includes:

- division/GERS IDs, classification, hierarchy, selected names, and Wikidata;
- source datasets, record IDs, licenses, timestamps, and OSM relation IDs;
- land/territorial area metadata, vertex counts, and geometry SHA-256 values;
- internal boundary adjacency and dispute/perspective summaries with samples;
- the exact release, query scope, tool version, and known limitations.

Geometry hashes make release diffs deterministic without turning the review
fixture into a browser geometry bundle. Deeper non-playable levels and internal
boundaries are aggregated after comparison so the checked-in JSON stays compact.
Raw geometry is streamed only for selected rows during the query and is not
retained by the importer.

The readable comparison is generated at
`docs/data-foundation/overture-bakeoff.md`. Neither file is loaded by the app.
