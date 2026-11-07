import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import {
  detailChunksFromTopology,
  mergeDetailFeatures,
} from "../../../src/data/detailGeometry";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import { REPLACEMENT_JOBS } from "../../../scripts/canonical/pipeline/replacements";

const root = path.resolve(__dirname, "../../..");
const world = loadAdmin1Topology(topology, countryRegions);
const chunks = detailChunksFromTopology(topology);

function pointCount(features: ReturnType<typeof loadAdmin1Topology>) {
  const count = (coordinates: unknown): number =>
    Array.isArray(coordinates)
      ? typeof coordinates[0] === "number"
        ? 1
        : coordinates.reduce((sum: number, item) => sum + count(item), 0)
      : 0;
  return features.reduce(
    (sum, feature) =>
      sum + count((feature.geometry as unknown as { coordinates: unknown }).coordinates),
    0,
  );
}

describe("country detail chunks", () => {
  it("has one chunk per replaced country, listed in the topology metadata", () => {
    expect(Object.keys(chunks).sort()).toEqual(
      REPLACEMENT_JOBS.map((job) => job.config.legacyCountryCode).sort(),
    );
  });

  describe.each(REPLACEMENT_JOBS.map((job) => [job.config.label, job] as const))(
    "%s",
    (_label, job) => {
      const code = job.config.legacyCountryCode;
      const chunkTopology = JSON.parse(
        readFileSync(path.join(root, "public/data", chunks[code]), "utf8"),
      );
      const detail = loadAdmin1Topology(chunkTopology, countryRegions);
      const base = world.filter((feature) => feature.properties.countryCode === code);

      it("serves the same units as the world topology", () => {
        expect(detail.map((feature) => feature.properties.id).sort()).toEqual(
          base.map((feature) => feature.properties.id).sort(),
        );
        expect(detail.every((feature) => feature.properties.countryCode === code)).toBe(true);
      });

      it("is drawn on a much finer grid than the world topology", () => {
        const [scaleX] = chunkTopology.transform.scale as number[];
        expect(scaleX).toBeLessThan(topology.transform.scale[0] / 20);
        // finer grid keeps at least as many vertices as the world version
        expect(pointCount(detail)).toBeGreaterThanOrEqual(pointCount(base));
      });
    },
  );
});

describe("mergeDetailFeatures", () => {
  it("swaps geometry but keeps identity, names and colour", () => {
    const [first, second] = world;
    const finer = {
      ...first,
      geometry: second.geometry,
      properties: { ...first.properties, name: "Renamed", colorIndex: 99 },
    };
    const merged = mergeDetailFeatures([first, second], [finer]);

    expect(merged[0].geometry).toBe(second.geometry);
    expect(merged[0].properties).toBe(first.properties);
    expect(merged[1]).toBe(second);
  });

  it("returns the same list when there is no detail", () => {
    const list = world.slice(0, 3);
    expect(mergeDetailFeatures(list, [])).toBe(list);
  });
});
