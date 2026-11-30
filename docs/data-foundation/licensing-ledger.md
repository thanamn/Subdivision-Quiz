# Data and media licensing ledger

This ledger is implementation guidance, not formal legal advice. Any new source
with terms that are not clearly compatible with the database's ODbL treatment
must remain excluded until reviewed.

## Asset boundaries

| Layer | Intended treatment | Notes |
| --- | --- | --- |
| Application code | Existing software license | Code remains separate from the geographic database. |
| Canonical geographic database | ODbL 1.0 | Contains Overture-derived data plus compatible Natural Earth, Wikidata, and reviewed manual data. |
| Generated runtime geographic files | ODbL 1.0 | Must link to the database license and attribution. |
| Flags, emblems, coats of arms | Per-asset license | Stored in a separate media ledger; Wikimedia Commons files do not inherit Wikidata CC0. |
| Reports and source manifests | Project documentation plus cited source terms | Should preserve source links, access/review dates, and uncertainty. |

## Source ledger

| Source | Role | Terms | Required handling |
| --- | --- | --- | --- |
| Overture Maps Divisions | Division identity, hierarchy, names, geometry, provenance | ODbL 1.0 | Attribute Overture and applicable contributors; identify public adapted databases as ODbL and offer them accordingly. |
| OpenStreetMap via Overture | Primary contributing source within Divisions | ODbL 1.0 | Preserve Overture/OSM attribution required by the release attribution guidance. |
| geoBoundaries via Overture | Contributing division geometry/hierarchy source | Included in Overture's ODbL Divisions release | Preserve release/source provenance and Overture attribution. |
| geoBoundaries gbOpen (direct) | ADM0 outlines for Vatican City and Tuvalu where Natural Earth geometry is degenerate | Per boundary: public domain (VAT) and ODbL 1.0 (TUV) | Each retained outline records its source URL, license, license URL, and retrieval date in `data/canonical/policies/country-outlines.json`; attribute geoBoundaries in `data-attribution.json`. |
| Natural Earth Admin-1 | Legacy geometry and naming fallback | Public domain | Credit is optional, but source/version should remain in provenance. |
| Wikidata structured data | Cross-references and structured labels | CC0 | Record QIDs and access timestamp. This does not license linked media. |
| Wikimedia Commons | Flags/emblems and file metadata | Per file | Store file URL, creator/credit, license name/URL, attribution, validity, and review date independently. |
| Project editorial records | Overrides, additions, exclusions, merges/splits, policy | Included in canonical database treatment | Require reason, reviewer/review date, source URL, source license, and validity where applicable. |

Primary references:

- [Overture attribution and licensing](https://docs.overturemaps.org/attribution/)
- [ODbL human-readable summary](https://opendatacommons.org/licenses/odbl/summary/)
- [Natural Earth terms](https://www.naturalearthdata.com/about/terms-of-use/)
- [Wikidata licensing](https://www.wikidata.org/wiki/Wikidata:Licensing)

## Open questions that block automatic incorporation

- Source-item licenses in Overture can differ at property level. The importer
  must retain them; a source not already covered by the published Divisions
  licensing/attribution statement should be reviewed before its value becomes
  canonical.
- ODbL's boundary between a derivative database and a produced work can be
  fact-specific. Runtime geographic extracts are conservatively treated here as
  ODbL database outputs.
- A remote media URL is not permission to redistribute the asset. The media
  validator can confirm metadata and references, not legal sufficiency.
- Government flags and emblems can be subject to non-copyright restrictions
  such as trademark, official-use, or dignity rules. Those require
  jurisdiction-specific review outside the database license.
