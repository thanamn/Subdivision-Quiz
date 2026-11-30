import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import outlines from "../../../data/canonical/policies/country-outlines.json";
import { detailChunksFromTopology } from "../../../src/data/detailGeometry";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import type { SubdivisionFeature } from "../../../src/domain/types";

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

describe("country outline fallbacks", () => {
  it("covers every country with at least one drawable unit", () => {
    const countries = new Set(world.map((feature) => feature.properties.countryCode));
    for (const code of countries) {
      const units = world.filter((feature) => feature.properties.countryCode === code);
      expect(
        units.some((feature) => feature.geometry !== null),
        `${code} has no drawable geometry`,
      ).toBe(true);
    }
  });

  describe.each(outlines.outlines.map((entry) => [entry.countryCode, entry] as const))(
    "%s",
    (code, entry) => {
      const chunkPath = chunks[code];
      const base = world.filter((feature) => feature.properties.countryCode === code);
      const chunkTopology = JSON.parse(
        readFileSync(path.join(root, "public/data", chunkPath), "utf8"),
      );
      const detail = loadAdmin1Topology(chunkTopology, countryRegions);

      it("is registered as the country's detail chunk", () => {
        expect(chunkPath).toBe(`detail/${code}.topo.json`);
      });

      it("still has a drawable world unit", () => {
        expect(base).toHaveLength(1);
        expect(base[0].geometry).not.toBeNull();
      });

      it("serves the same unit as the world topology", () => {
        expect(detail.map((feature) => feature.properties.id)).toEqual(
          base.map((feature) => feature.properties.id),
        );
        expect(detail[0].properties.adm1Code).toBe(entry.adm1Code);
      });

      it("replaces a degenerate world shape with real outline detail", () => {
        expect(pointCount(detail[0])).toBeGreaterThan(40);
        expect(pointCount(detail[0])).toBeGreaterThan(pointCount(base[0]) * 4);
      });

      it("is drawn on a finer grid than the world topology", () => {
        const [scaleX] = chunkTopology.transform.scale as number[];
        expect(scaleX).toBeLessThan(topology.transform.scale[0] / 20);
      });
    },
  );
});
