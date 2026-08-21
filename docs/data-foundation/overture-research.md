# Overture Divisions research note

Research date: 2026-08-22. This note records implementation guidance, not legal
advice.

## Pinned release

The proof of concept pins Overture release `2026-08-19.0`. The official release
calendar calls it the current release and associates it with schema `v1.18.0`.
The release contains 4,658,700 `division`, 1,074,177 `division_area`, and 87,533
`division_boundary` rows according to its STAC collections.

There is a metadata inconsistency that the importer must retain: the exact
release STAC catalog currently reports `schema:version: null` and links to a
`vNone` schema tag, even though the release calendar reports `v1.18.0`. The pin
therefore records `v1.18.0` as calendar-verified and the STAC value as null. A
future importer should reject an unexpected release rather than silently use
`latest`.

Overture retains publicly distributed data releases for at most about 60 days.
Bridge files, changelogs, and release notes have longer retention, but a pinned
GeoParquet path alone is not a durable reproducibility strategy. Reviewed
source extracts or derivative snapshots must be retained under the applicable
ODbL terms.

Sources: [release calendar](https://docs.overturemaps.org/release-calendar/),
[STAC catalog](https://stac.overturemaps.org/), and
[cloud catalog guide](https://docs.overturemaps.org/getting-data/cloud-sources/).

## What the three feature types mean

- `division` is a point representation of an official or non-official
  organization of people. It carries names, hierarchy, administrative level,
  local type, codes, perspectives, Wikidata ID, and provenance.
- `division_area` is a polygon or multipolygon tied to a `division_id`. Land
  and territorial geometry variants are explicit through `is_land` and
  `is_territorial`.
- `division_boundary` is an oriented line between exactly two divisions. It
  distinguishes land/territorial and disputed boundaries and can carry
  perspective metadata.

`division.country` is not sovereign ownership. Dependencies such as Puerto Rico
receive their own alpha-2 code, and synthetic codes are allowed when no
internationally recognized code is available. `region` is the principal
ISO-like subdivision code inherited down the hierarchy. Multiple hierarchies
can exist; the first is the default, not necessarily an uncontested truth.

Sources: [Divisions guide](https://docs.overturemaps.org/guides/divisions/),
[Division schema](https://docs.overturemaps.org/schema/reference/divisions/division/),
[DivisionArea schema](https://docs.overturemaps.org/schema/reference/divisions/division_area/),
and [DivisionBoundary schema](https://docs.overturemaps.org/schema/reference/divisions/division_boundary/).

## Access strategy

The supported cloud-native path is projected, filtered GeoParquet access rather
than a theme download. The full Divisions theme is documented at roughly 6.4
GB. The vertical slice uses DuckDB with `httpfs`, selects only needed columns,
and restricts country codes and administrative subtypes.

STAC is the machine-readable discovery layer. It exposes release identity,
feature counts, extents, licenses, column metadata, Parquet items, and PMTiles
links. PMTiles are useful for review, but Overture describes them as inspection
artifacts rather than production cartography.

## GERS and release change handling

GERS IDs are intended to remain stable across releases and connect reference
features, the registry, changelog, and bridge files. They are strong external
cross-references, not suitable as the project's only identity:

- Records can be added, removed, split, merged, or reclassified.
- The registry records lifecycle information across releases.
- Changelogs identify changed columns and should drive review queues.
- Bridge files connect selected source datasets to GERS IDs, but support is
  asymmetric. Current documentation shows Divisions bridge partitions for
  `division` and `division_area`, not `division_boundary`.
- The June 2025 UUID migration and later schema changes are explicit historical
  integration breakpoints.

Sources: [GERS overview](https://docs.overturemaps.org/gers/),
[registry](https://docs.overturemaps.org/gers/registry/),
[bridge files](https://docs.overturemaps.org/gers/bridge-files/), and
[data changelog](https://docs.overturemaps.org/gers/changelog/).

## Provenance and names

`sources` supports property-level provenance, including dataset, license,
record ID, update time, provider, resource, version, and a property path.
Overture name rules retain value, variant, language, validity/range metadata,
and perspectives. That structure is a useful input but cannot directly decide
quiz answer policy.

One concrete example is Mexico City. Overture reports `Ciudad de México` as the
primary name, `Mexico City` as English common, `Distrito Federal` as alternate,
and `CDMX` as a short name. The project should be able to accept the genuine
short name while continuing to reject the ISO tail `CMX` and code `MX-CMX`.

## Known limitations and observed risks

The Divisions theme is primarily a conflation of OpenStreetMap and
geoBoundaries. Overture documents global country/dependency/region/county
coverage, macroregion categorization issues, and spotty sub-county coverage. It
also says no cross-source matching or attribute-merging step is documented for
the theme.

The live representative query found:

- Japan: 47 `region` records, matching the current quiz.
- United States: 51 `region` records. Overseas dependencies are separate
  `dependency` records and must be connected by project jurisdiction policy.
- France: 13 `region` records under `FR`; overseas entities have independent
  dependency/country hierarchies. A France quiz therefore needs an explicit
  collection definition.
- Vietnam: 34 current `region` records with 2026 source update timestamps,
  matching the project's manual reorganization count.
- Indonesia: 38 `region` records versus Natural Earth's 33.
- Mexico: 32 `region` records versus Natural Earth's 33.
- Cyprus: six regions, but the sample records do not express the island's
  contested control through `perspectives`.
- Western Sahara: the Q6250 record appears as a Morocco `region` and carries no
  perspective metadata. This is direct evidence that absence of Overture
  dispute metadata cannot be interpreted as editorial consensus.
- Dependencies can expose very different playable levels: Puerto Rico has 78
  `region` rows; Guam 19; French Polynesia 5; New Caledonia 3; Vatican City has
  no first-level region. Each requires a jurisdiction decision.

## Decision for the foundation

Overture is a preferred candidate source, not the canonical truth. The project
will own IDs and policy. Ingested values keep field-level source references,
and the precedence order is:

```text
explicit project editorial decision
  > jurisdiction policy
  > preferred authoritative enrichment
  > Overture candidate value
  > legacy fallback
```

Conflicting upstream refreshes are review findings. They must not overwrite an
editorial decision silently.
