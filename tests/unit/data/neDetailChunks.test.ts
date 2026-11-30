import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import { detailChunksFromTopology } from "../../../src/data/detailGeometry";
import type { SubdivisionFeature } from "../../../src/domain/types";
import { loadAdmin1Topology } from "../../../src/geo/topology";

const root = path.resolve(__dirname, "../../..");
const world = loadAdmin1Topology(topology, countryRegions);
const chunks = detailChunksFromTopology(topology);

function pointCount(feature: SubdivisionFeature) {
  const geometry = feature.geometry;
  if (!geometry) {
    return 0;
  }
  const rings =
    geometry.type === "Polygon"
      ? geometry.coordinates
      : geometry.coordinates.flat();
  return rings.reduce((count, ring) => count + ring.length, 0);
}

// Countries that used to rely on the 4% world geometry and now have a Natural
// Earth fallback chunk. A sample keeps the test fast while covering the classes:
// large European lists, an archipelago, a post-Soviet list and a special code.
const fallbackCodes = ["GBR", "FRA", "ITA", "ESP", "JPN", "MEX", "IRL", "LKA", "BEL", "NLD"];

describe("Natural Earth detail fallbacks", () => {
  describe.each(fallbackCodes)("%s", (code) => {
    const chunkPath = chunks[code];
    const chunkTopology = JSON.parse(
      readFileSync(path.join(root, "public/data", chunkPath), "utf8"),
    );
    const detail = loadAdmin1Topology(chunkTopology, countryRegions);
    const base = world.filter((feature) => feature.properties.countryCode === code);

    it("serves the same units as the world topology", () => {
      expect(detail.map((feature) => feature.properties.id).sort()).toEqual(
        base.map((feature) => feature.properties.id).sort(),
      );
    });

    it("keeps real geometry on a finer grid", () => {
      const [scaleX] = chunkTopology.transform.scale as number[];
      expect(scaleX).toBeLessThan(topology.transform.scale[0] / 20);
      expect(detail.every((feature) => pointCount(feature) > 0)).toBe(true);
    });

    it("has more outline detail than the world geometry", () => {
      const detailPoints = detail.reduce((count, feature) => count + pointCount(feature), 0);
      const worldPoints = base.reduce((count, feature) => count + pointCount(feature), 0);
      expect(detailPoints).toBeGreaterThan(worldPoints);
    });
  });
});
