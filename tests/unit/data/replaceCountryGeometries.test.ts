import { feature as topojsonFeature } from "topojson-client";
import { describe, expect, it } from "vitest";
import {
  decodeArc,
  replaceCountryGeometries,
  type TopologyLike,
} from "../../../scripts/canonical/pipeline/geometry";
import type { RuntimeTopology } from "../../../scripts/canonical/pipeline/types";

// A 1-degree grid keeps the arithmetic obvious: 1 quantized unit = 1 degree.
const transform = { scale: [1, 1] as [number, number], translate: [0, 0] as [number, number] };

function rect(x0: number, y0: number, x1: number, y1: number) {
  // clockwise (y up), like the exterior rings the pipeline produces
  return [
    [x0, y0],
    [0, y1 - y0],
    [x1 - x0, 0],
    [0, y0 - y1],
    [x0 - x1, 0],
  ];
}

const target = {
  type: "Topology",
  transform,
  arcs: [rect(0, 0, 4, 4), rect(10, 10, 14, 14), rect(20, 0, 24, 4)],
  objects: {
    admin1: {
      type: "GeometryCollection",
      geometries: [
        { type: "Polygon", arcs: [[0]], properties: { adm0_a3: "AAA", adm1_code: "AAA-1" } },
        { type: "Polygon", arcs: [[1]], properties: { adm0_a3: "BBB", adm1_code: "BBB-1" } },
        { type: "Polygon", arcs: [[2]], properties: { adm0_a3: "AAA", adm1_code: "AAA-2" } },
      ],
    },
  },
} as unknown as RuntimeTopology;

// Finer source grid (0.5 degree) with one big square and one tiny island.
const source: TopologyLike = {
  type: "Topology",
  transform: { scale: [0.5, 0.5], translate: [100, 0] },
  arcs: [
    // 100..104 square, in 0.5 steps => 8 units
    [[0, 0], [0, 8], [8, 0], [0, -8], [-8, 0]],
    // a 0.1-degree island that collapses on a 1-degree grid
    [[20, 20], [0, 0], [0, 0], [0, 0], [0, 0]],
    [[40, 0], [0, 4], [4, 0], [0, -4], [-4, 0]],
  ],
  objects: {
    overture: {
      geometries: [
        { type: "MultiPolygon", arcs: [[[0]], [[1]]] },
        { type: "Polygon", arcs: [[2]] },
      ],
    },
  },
};

function replace() {
  return replaceCountryGeometries(target, {
    legacyCountryCode: "AAA",
    source,
    // the fixtures are tiny and exact, so keep every point
    simplifyCells: 0,
    items: [
      {
        sourceGeometry: source.objects.overture.geometries![0],
        properties: { adm0_a3: "AAA", adm1_code: "AAA-NEW-1" },
      },
      {
        sourceGeometry: source.objects.overture.geometries![1],
        properties: { adm0_a3: "AAA", adm1_code: "AAA-NEW-2" },
      },
    ],
  });
}

function featuresOf(topology: RuntimeTopology) {
  return topojsonFeature(
    topology as never,
    Object.values(topology.objects)[0] as never,
  ) as unknown as {
    features: Array<{
      geometry: { type: string; coordinates: unknown } | null;
      properties: { adm0_a3: string; adm1_code: string };
    }>;
  };
}

describe("replaceCountryGeometries", () => {
  it("replaces only the named country and keeps other features' geometry exact", () => {
    const { topology, stats } = replace();
    const before = featuresOf(target).features.find(
      (item) => item.properties.adm1_code === "BBB-1",
    );
    const after = featuresOf(topology).features.find(
      (item) => item.properties.adm1_code === "BBB-1",
    );

    expect(stats.removedFeatures).toBe(2);
    expect(after?.geometry).toEqual(before?.geometry);
    expect(
      featuresOf(topology).features.map((item) => item.properties.adm1_code).sort(),
    ).toEqual(["AAA-NEW-1", "AAA-NEW-2", "BBB-1"]);
  });

  it("re-quantizes new arcs onto the target grid", () => {
    const { topology } = replace();
    const square = featuresOf(topology).features.find(
      (item) => item.properties.adm1_code === "AAA-NEW-1",
    );
    const ring = (square?.geometry?.coordinates as number[][][][])[0][0];

    expect(ring[0]).toEqual([100, 0]);
    expect(ring[1]).toEqual([100, 4]);
    expect(ring[2]).toEqual([104, 4]);
  });

  it("drops rings that collapse below the target grid instead of keeping slivers", () => {
    const { topology, stats } = replace();
    const square = featuresOf(topology).features.find(
      (item) => item.properties.adm1_code === "AAA-NEW-1",
    );

    expect(stats.droppedRings).toBe(1);
    expect(square?.geometry?.type).toBe("MultiPolygon");
    expect((square?.geometry?.coordinates as unknown[]).length).toBe(1);
  });

  it("prunes arcs nothing references and is idempotent", () => {
    const first = replace();
    const arcCount = first.topology.arcs as unknown[];

    // 1 retained foreign arc + 2 new arcs; the 2 replaced legacy arcs are gone.
    expect(arcCount).toHaveLength(3);

    const second = replaceCountryGeometries(first.topology, {
      legacyCountryCode: "AAA",
      source,
      simplifyCells: 0,
      items: [
        {
          sourceGeometry: source.objects.overture.geometries![0],
          properties: { adm0_a3: "AAA", adm1_code: "AAA-NEW-1" },
        },
        {
          sourceGeometry: source.objects.overture.geometries![1],
          properties: { adm0_a3: "AAA", adm1_code: "AAA-NEW-2" },
        },
      ],
    });
    expect(second.topology).toEqual(first.topology);
  });

  it("refuses to merge into an unquantized topology", () => {
    expect(() =>
      replaceCountryGeometries({ ...target, transform: undefined } as unknown as RuntimeTopology, {
        legacyCountryCode: "AAA",
        source,
        items: [],
      }),
    ).toThrow(/quantized/);
  });

  it("decodes delta-encoded arcs back to coordinates", () => {
    expect(decodeArc([[0, 0], [2, 0], [0, 2]], { scale: [0.5, 0.5], translate: [10, 20] })).toEqual([
      [10, 20],
      [11, 20],
      [11, 21],
    ]);
  });
});
