import { describe, expect, it } from "vitest";
import metrics from "../../../benchmarks/geometry-bakeoff/asia/assets/metrics.json";
import current from "../../../benchmarks/geometry-bakeoff/asia/assets/natural-earth-current.topo.json";
import balanced from "../../../benchmarks/geometry-bakeoff/asia/assets/overture-balanced.topo.json";
import compact from "../../../benchmarks/geometry-bakeoff/asia/assets/overture-compact.topo.json";
import detail from "../../../benchmarks/geometry-bakeoff/asia/assets/overture-detail.topo.json";

function geometryCount(topology: typeof current) {
  const object = Object.values(topology.objects)[0];
  return object.geometries.length;
}

describe("Asia geometry bake-off artifacts", () => {
  it("pins and attributes the non-production regional candidates", () => {
    for (const topology of [current, detail, balanced, compact]) {
      expect(topology.metadata).toMatchObject({
        purpose: "non-production-geometry-bakeoff",
        release: "2026-08-19.0",
        license: "ODbL-1.0",
        scope: "asia",
        scopeLabel: "Asia",
      });
    }

    expect(geometryCount(current)).toBe(1_118);
    for (const topology of [detail, balanced, compact]) {
      expect(geometryCount(topology as typeof current)).toBe(989);
    }
  });

  it("makes regional coverage and processing caveats reviewable", () => {
    expect(metrics).toMatchObject({
      purpose: "non-production-geometry-bakeoff",
      releaseId: "2026-08-19.0",
      scope: "asia",
    });
    expect(metrics.membership.catalogAlpha3Codes).toHaveLength(58);
    expect(metrics.membership.overtureAlpha2Codes).toHaveLength(50);
    expect(metrics.membership.unmappedCatalogCodes).toEqual([
      "CYN",
      "ESB",
      "IOA",
      "KAB",
      "KAS",
      "PGA",
      "PSX",
      "WSB",
    ]);
    expect(metrics.rawSource).toMatchObject({
      feature_count: 989,
      selected_country_count: 49,
      missingCountryCodes: ["PS"],
    });

    const byLabel = new Map(
      metrics.candidates.map((candidate) => [candidate.label, candidate]),
    );
    expect(byLabel.get("overture-detail")?.unrepairedIntersections).toBe(18);
    expect(byLabel.get("overture-balanced")?.unrepairedIntersections).toBe(14);
    expect(byLabel.get("overture-compact")?.unrepairedIntersections).toBe(14);
  });

  it("keeps the compact tier bounded relative to the current regional asset", () => {
    const byLabel = new Map(
      metrics.candidates.map((candidate) => [candidate.label, candidate]),
    );
    const currentMetric = byLabel.get("natural-earth-current");
    const detailMetric = byLabel.get("overture-detail");
    const balancedMetric = byLabel.get("overture-balanced");
    const compactMetric = byLabel.get("overture-compact");

    expect(detailMetric?.renderedCoordinatePositions).toBeGreaterThan(
      balancedMetric?.renderedCoordinatePositions || 0,
    );
    expect(balancedMetric?.renderedCoordinatePositions).toBeGreaterThan(
      compactMetric?.renderedCoordinatePositions || 0,
    );
    expect(compactMetric?.renderedCoordinatePositions).toBeGreaterThan(
      currentMetric?.renderedCoordinatePositions || 0,
    );
    expect(compactMetric?.gzipBytes).toBeLessThan(225 * 1024);
    expect(compactMetric?.vertexRatioToCurrent).toBeLessThan(2);
  });
});
