# Overture Divisions representative bake-off

Generated from pinned release `2026-08-19.0` on 2026-08-22. The release calendar reports schema `v1.18.0`; the exact STAC catalog reports `null`.

This review extract contains 254 division candidates, 406 land/territorial geometry fingerprints, and 914 internal boundary records across 9 representative cases. It is ODbL-1.0 data. No production runtime asset or quiz behavior uses it yet.

## Comparison summary

| Case | Current runtime | Overture playable candidates | Direct crosswalks | Geometry variants | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Japan | 47 | 47 | 47 | 86 | Structurally aligned; review |
| United States and overseas territories | 73 | 51 | 51 | 74 | Policy/diff review required |
| France and overseas jurisdictions | 120 | 13 | 2 | 13 | Policy/diff review required |
| Vietnam after the 2025 reorganization | 34 | 34 | 34 | 55 | Structurally aligned; review |
| Indonesia | 33 | 38 | 33 | 75 | Policy/diff review required |
| Singapore and Vatican City | 6 | 5 | 0 | 5 | Policy/diff review required |
| Cyprus | 5 | 6 | 5 | 6 | Policy/diff review required |
| Western Sahara perspective probe | 1 | 1 | 1 | 2 | Policy/diff review required |
| Mexico | 32 | 32 | 32 | 37 | Structurally aligned; review |

Direct crosswalks prefer ISO 3166-2, then Wikidata, then normalized names. A direct match is evidence for review, not automatic canonical identity.

## Case findings

### Japan

Straightforward 47-prefecture control case.

- Counts: current runtime 47; selected Overture level 47; 0 dependency records are present outside or above that selected level.
- Source levels: JP country L0=1, JP region L1=47.
- Crosswalk: 47 direct matches (47 ISO, 0 Wikidata, 0 name).
- Legacy-only sample: none.
- Overture-only sample: none.
- Geometry: 86 variants (39 land, 39 territorial, 8 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 0 lack an ISO-like region code; 0 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 145 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-07-23T06:19:23Z.
- Review conclusion: Counts and identifiers align well; retain a routine name/geometry review before migration.

### United States and overseas territories

Separate administration, sovereignty, physical region, and quiz collection.

- Counts: current runtime 73; selected Overture level 51; 6 dependency records are present outside or above that selected level.
- Source levels: AS dependency L1=1, AS region L2=5, GU dependency L1=1, GU region L2=19, MP dependency L1=1, MP region L2=4, PR dependency L1=1, PR region L2=78, UM dependency L1=1, UM region L2=9, US country L0=1, US region L1=51, VI dependency L1=1, VI region L2=2.
- Crosswalk: 51 direct matches (51 ISO, 0 Wikidata, 0 name).
- Legacy-only sample: Johnston Atoll, Saint Croix, Puerto Rico, Saint John, Saint Thomas, Western District, Eastern District, Manu'a Islands, Guam, Rota, and 12 more.
- Overture-only sample: none.
- Geometry: 74 variants (23 land, 23 territorial, 28 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 0 lack an ISO-like region code; 0 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 378 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-07-23T05:18:14Z.
- Review conclusion: The 51 US regions align, but dependencies and their subregions sit at different hierarchy depths; collections must be explicit.

### France and overseas jurisdictions

Compare mainland regions with independently coded overseas hierarchies.

- Counts: current runtime 120; selected Overture level 13; 11 dependency records are present outside or above that selected level.
- Source levels: BL dependency L1=1, FR country L0=1, FR region L1=13, GF dependency L1=1, GF region L2=3, GP dependency L1=1, GP region L2=2, MF country L0=1, MQ dependency L1=1, MQ region L2=4, NC dependency L1=1, NC region L2=3, PF dependency L1=1, PF region L2=5, and 8 more.
- Crosswalk: 2 direct matches (0 ISO, 0 Wikidata, 2 name).
- Legacy-only sample: French Guiana, Saint Martin, Nord, Ardennes, Aisne, Meuse, Meurthe-et-Moselle, Moselle, Alpes-Maritimes, Alpes-de-Haute-Provence, and 108 more.
- Overture-only sample: Auvergne-Rhône-Alpes, Occitania, Nouvelle-Aquitaine, Bourgogne – Franche-Comté, Normandy, Centre-Val de Loire, Provence-Alpes-Côte d'Azur, Ile-de-France, Pays de la Loire, Hauts-de-France, and 1 more.
- Geometry: 13 variants (0 land, 0 territorial, 13 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 0 lack an ISO-like region code; 0 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 113 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-07-23T10:13:21Z.
- Review conclusion: Natural Earth and Overture select fundamentally different levels. France and every overseas hierarchy require separate policy decisions.

### Vietnam after the 2025 reorganization

Confirm the current 34-unit provincial-level hierarchy and source timestamps.

- Counts: current runtime 34; selected Overture level 34; 0 dependency records are present outside or above that selected level.
- Source levels: VN country L0=1, VN region L1=34.
- Crosswalk: 34 direct matches (32 ISO, 0 Wikidata, 2 name).
- Legacy-only sample: none.
- Overture-only sample: none.
- Geometry: 55 variants (21 land, 21 territorial, 13 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 0 lack an ISO-like region code; 0 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 81 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-07-23T10:20:30Z.
- Review conclusion: The 34-unit count aligns with the project override; crosswalk IDs and local display-name policy still need review.

### Indonesia

Complex archipelago and recent province additions.

- Counts: current runtime 33; selected Overture level 38; 0 dependency records are present outside or above that selected level.
- Source levels: ID country L0=1, ID region L1=38.
- Crosswalk: 33 direct matches (33 ISO, 0 Wikidata, 0 name).
- Legacy-only sample: none.
- Overture-only sample: North Kalimantan, Southwest Papua, Highland Papua, South Papua, Central Papua.
- Geometry: 75 variants (37 land, 37 territorial, 1 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 0 lack an ISO-like region code; 1 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 105 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-07-11T02:39:55Z.
- Review conclusion: Overture exposes the current 38 provinces while the legacy runtime has 33; the five additions require identity and geometry review.

### Singapore and Vatican City

One small state with five playable regions and one with no first-level regions.

- Counts: current runtime 6; selected Overture level 5; 0 dependency records are present outside or above that selected level.
- Source levels: SG country L0=1, SG region L1=5, VA country L0=1.
- Crosswalk: 0 direct matches (0 ISO, 0 Wikidata, 0 name).
- Legacy-only sample: Vatican City, South West Community Development Council, Central Singapore Community Development Council, South East Community Development Council, North East Community Development Council, North West.
- Overture-only sample: North-east Region, North Region, Central Region, East Region, West Region.
- Geometry: 5 variants (0 land, 0 territorial, 5 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 5 lack an ISO-like region code; 0 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 10 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-06-20T03:08:07Z.
- Review conclusion: Singapore has five region candidates; Vatican City has no first-level region and needs a one/no-subdivision product decision.

### Cyprus

Ambiguous and perspective-sensitive administrative coverage.

- Counts: current runtime 5; selected Overture level 6; 0 dependency records are present outside or above that selected level.
- Source levels: CY country L0=1, CY region L1=6.
- Crosswalk: 5 direct matches (0 ISO, 0 Wikidata, 5 name).
- Legacy-only sample: none.
- Overture-only sample: Kyrenia.
- Geometry: 6 variants (0 land, 0 territorial, 6 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 6 lack an ISO-like region code; 6 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 10 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2023-12-12T00:00:00Z.
- Review conclusion: Overture has six districts, but the queried divisions and boundaries carry no perspective metadata; do not infer neutrality.

### Western Sahara perspective probe

Verify whether hierarchy and dispute metadata represent the contested status.

- Counts: current runtime 1; selected Overture level 1; 0 dependency records are present outside or above that selected level.
- Source levels: MA region L1=1.
- Crosswalk: 1 direct matches (0 ISO, 0 Wikidata, 1 name).
- Legacy-only sample: none.
- Overture-only sample: none.
- Geometry: 2 variants (1 land, 1 territorial, 0 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 1 lack an ISO-like region code; 0 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 0 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-07-08T19:39:19Z.
- Review conclusion: The record is placed under Morocco and has no perspective metadata. This must remain a manual political-policy review case.

### Mexico

Known name-versus-code cases and the expected 32 federal entities.

- Counts: current runtime 32; selected Overture level 32; 0 dependency records are present outside or above that selected level.
- Source levels: MX country L0=1, MX region L1=32.
- Crosswalk: 32 direct matches (31 ISO, 1 Wikidata, 0 name).
- Legacy-only sample: none.
- Overture-only sample: none.
- Geometry: 37 variants (5 land, 5 territorial, 27 combined); 0 playable divisions lack an area in this extract.
- Identifiers: 0 lack an ISO-like region code; 0 lack Wikidata IDs.
- Perspective/adjacency: 0 divisions carry perspectives; 0 of 72 internal boundaries are flagged disputed and 0 carry perspective metadata.
- Latest contributing-source timestamp in selected rows: 2026-07-23T01:51:00Z.
- Review conclusion: The 32-entity level aligns. Typed name policy is still required to accept CDMX while rejecting ISO/postal/code forms.

## Editorial overlay survival proof

The current Overture Mexico City record `58f7fe14-0bdb-4078-998d-dcd77f095dfe` was reimported, then the separate editorial decision was reapplied to stable project ID `sq-subdivision-mx-cmx`.

| Candidate | Typed kind | Quiz result | Decision source |
| --- | --- | --- | --- |
| CDMX | abbreviation | accepted | editorial-mx-cdmx-answer-policy-v1 |
| MX-CMX | iso-code | rejected | editorial-mx-cdmx-answer-policy-v1 |
| CMX | administrative-code | rejected | editorial-mx-cdmx-answer-policy-v1 |
| D.F. | postal-code | rejected | editorial-mx-cdmx-answer-policy-v1 |

Unmatched editorial rejections: 0. A nonzero value is a refresh conflict requiring review, not a reason to discard the decision.

## Decision gates before migration

1. Approve a jurisdiction policy and political perspective for each case; Overture subtype/admin level is only a candidate.
2. Resolve every unmatched/duplicate crosswalk and retain project IDs across source changes.
3. Review land versus territorial geometry choice, topology, small-place playability, and source freshness.
4. Expand typed-name import beyond this compact extract and review code/abbreviation classification.
5. Complete per-entity media coverage and per-asset licensing; this extract reports linkage IDs, not media rights.
6. Retain reviewed derivative inputs before Overture's public release-retention window expires.

## Query limitations

- The checked-in extract keeps selected common names and name rules, not every translated name.
- Country/subtype filtering is a source bake-off and is not the final jurisdiction policy.
- Absence of perspective metadata is not interpreted as absence of a dispute.
- Geometry comparison in this iteration uses variant metadata, bounding boxes, vertex counts, and WKB hashes. Visual/topological QA is a later review step.
- The extract intentionally does not resolve the release calendar/STAC schema-version inconsistency.
