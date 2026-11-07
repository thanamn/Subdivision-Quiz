# Map picker ideas (not scheduled)

Two ideas for the "Choose a map" menu, noted 2026-11-08. Neither is built.

1. **Previews.** Each list gets a small world map with the area it covers highlighted and the rest
   greyed out, so people see what they are in for. Small lists (a country, a small region) zoom in
   a little. Needs a cheap, pre-rendered shape per list so the menu does not draw thousands of
   paths; the country shapes in `admin1.topo.json` can be dissolved once at build time.
2. **Pick on the map.** A central map is the picker. Hovering a member of a list highlights the
   other members (hover the USA, North America lights up) and clicking selects that list. Lists
   overlap (a country is in a continent, a subregion, and collections), so the interaction needs
   a rule for which list wins and a way to cycle through the others, for example a tab strip of
   the lists the hovered country belongs to.

Both would reuse the region and collection definitions in `data/canonical/policies/regions.json`
and the continent/entity table in `data/canonical/policies/entities.json`, so no new membership
data is needed.
