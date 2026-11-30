import { describe, expect, it } from "vitest";
import metrics from "../../../benchmarks/geometry-bakeoff/japan/assets/metrics.json";
import current from "../../../benchmarks/geometry-bakeoff/japan/assets/natural-earth-current.topo.json";
import balanced from "../../../benchmarks/geometry-bakeoff/japan/assets/overture-balanced.topo.json";
import compact from "../../../benchmarks/geometry-bakeoff/japan/assets/overture-compact.topo.json";
import detail from "../../../benchmarks/geometry-bakeoff/japan/assets/overture-detail.topo.json";

function geometryCount(topology: typeof current) {
  const object = Object.values(topology.objects)[0];
  return object.geometries.length;
}

describe("Japan geometry bake-off artifacts", () => {
  it("keeps all candidates pinned, attributed, and outside production", () => {
    for (const topology of [current, detail, balanced, compact]) {
      expect(geometryCount(topology as typeof current)).toBe(47);
      expect(topology.metadata).toMatchObject({
        purpose: "non-production-geometry-bakeoff",
        release: "2026-08-19.0",
        license: "ODbL-1.0",
        country: "JP",
      });
    }
  });

  it("records a bounded simplification ladder", () => {
    expect(metrics).toMatchObject({
      purpose: "non-production-geometry-bakeoff",
      releaseId: "2026-08-19.0",
      country: "JP",
    });
    expect(metrics.rawSource).toMatchObject({
      feature_count: 47,
      vertex_count: 620987,
    });

    const byLabel = new Map(
      metrics.candidates.map((candidate) => [candidate.label, candidate]),
    );
    const currentMetric = byLabel.get("natural-earth-current");
    const detailMetric = byLabel.get("overture-detail");
    const balancedMetric = byLabel.get("overture-balanced");
    const compactMetric = byLabel.get("overture-compact");
    expect(currentMetric?.renderedCoordinatePositions).toBe(731);
    expect(detailMetric?.renderedCoordinatePositions).toBeGreaterThan(
      balancedMetric?.renderedCoordinatePositions || 0,
    );
    expect(balancedMetric?.renderedCoordinatePositions).toBeGreaterThan(
      compactMetric?.renderedCoordinatePositions || 0,
    );
    expect(compactMetric?.renderedCoordinatePositions).toBeGreaterThan(
      currentMetric?.renderedCoordinatePositions || 0,
    );
    expect(detailMetric?.rawVertexRetention).toBeLessThan(0.02);
    expect(balancedMetric?.gzipBytes).toBeLessThan(25 * 1024);
  });
});
