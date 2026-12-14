# Multi-level runtime

**Status:** first slice shipped for Chile on 2026-12-14. The eight
finer-than-first-level countries still need their default swap.

This document describes how the app serves more than one administrative level
for a country without changing the existing default-level behaviour for every
other country.

## Scope and URL

A country scope can carry an optional level:

```text
/?country=CHL                 # default level (regions)
/?country=CHL&level=province  # alternate level (provinces)
```

- `Scope` is `{ kind: "country", value, level? }`.
- Omitting `level` keeps the existing progress key: `country:CHL`.
- Including it creates a separate key: `country:CHL:province`.
- The default level is never written to the URL.
- An unknown level in the URL falls back to the default once the level index is
  loaded.

## Level index and chunks

`npm run data:levels` reads:

- `data/canonical/policies/level-chunks.json`
- the retained Overture extract and detail geometry
- `public/data/country-regions.json`

It writes:

- `public/data/country-levels.json`
- one chunk per non-default level under `public/data/levels/`

The default level stays in `public/data/admin1.topo.json`; it is not duplicated
as a chunk. An alternate chunk is loaded lazily by `useCountryLevel` only when
that level is selected.

Current pilot:

| Country | Default | Alternate |
| --- | --- | --- |
| Chile | 16 regions | 56 provinces |

Both counts are official (BCN), and both geometries come from the retained
Overture `2026-10-21.0` release.

## UI

- `LevelPicker` appears in the top bar only for countries with more than one
  level.
- The label becomes `Chile · Provinces`.
- Completion, review, share and reset all use the active level's features and
  progress key.
- The world/region picker still counts the default level; the level picker shows
  the alternate count.

## What still needs work

The Chile pilot adds a **finer** alternate without changing the default. The
eight countries whose current list is finer than the official first level need
a different migration:

1. Replace their world-topology features with the official first level.
2. Keep the current finer list as an alternate chunk.
3. Migrate existing progress from the old fine-level key to the alternate key.
4. Update the picker count and completion copy.

That work is tracked as TODO-03. The runtime model, level chunk generator, URL
shape, and progress isolation are already in place.

## Adding another alternate

1. Add the country and its levels to
   `data/canonical/policies/level-chunks.json`.
2. Ensure the retained extract and detail geometry contain both levels.
3. Run `npm run data:levels`.
4. Add or update a test that loads the chunk and checks its count and identities.
5. Run `npm run check`.
