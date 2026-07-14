import { geoEqualEarth, geoMercator, geoPath } from "d3-geo";
import { describe, expect, it, vi } from "vitest";
import type { Geometry } from "geojson";
import type { Scope, SubdivisionFeature } from "../../../src/domain/types";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";
import {
  countryOutlinePathForFeatures,
  featureCollection,
  focusTransformForItem,
  tinyMarkerForFeature,
  tinyMarkerHitRadius,
  tinyMarkerOpacity,
  tinyMarkerRadius,
  tinyScreenSize,
  viewportBoundsForTransform,
  visibleTinyMarkerItems,
} from "../../../src/map/mapGeometry";
import { FOCUS_TINY_MIN_ZOOM, WIDTH, HEIGHT } from "../../../src/map/mapConstants";
import type { PathDatum } from "../../../src/map/mapTypes";
import { projectionForScope } from "../../../src/map/QuizMap";

const countryScope: Scope = { kind: "country", value: "TST" };
const worldScope: Scope = { kind: "world", value: "world" };
const allFeatures = loadAdmin1Topology(
  topology,
  countryRegions as CountryRegionLookup,
);

function makeFeature(
  id: string,
  geometry: Geometry,
  countryCode = "TST",
): SubdivisionFeature {
  return {
    type: "Feature",
    id,
    geometry,
    properties: {
      adm1Code: id,
      aliases: [id],
      colorIndex: 0,
      country: countryCode === "TST" ? "Testland" : "Otherland",
      countryCode,
      id,
      localNames: [],
      name: id,
      nativeNames: [],
      region: "Test Region",
      subregion: "Test Subregion",
      type: "Province",
      typeEn: "Province",
    },
  };
}

function square(left: number, bottom: number, size: number): Geometry {
  return {
    type: "Polygon",
    coordinates: [
      [
        [left, bottom],
        [left + size, bottom],
        [left + size, bottom + size],
        [left, bottom + size],
        [left, bottom],
      ],
    ],
  };
}

function mapPath(scale = 100) {
  return geoPath(geoMercator().scale(scale).translate([WIDTH / 2, HEIGHT / 2]));
}

describe("scope projections", () => {
  it("renders Antarctica as a bounded polar shape instead of its complement", () => {
    const antarcticScope: Scope = { kind: "region", value: "Antarctic" };
    const antarcticFeatures = allFeatures.filter(
      (feature) => feature.properties.region === "Antarctic",
    );
    const antarctica = antarcticFeatures.find(
      (feature) => feature.properties.id === "ATA+00?",
    );
    const projection = projectionForScope(antarcticScope);
    projection.fitExtent(
      [
        [18, 18],
        [WIDTH - 18, HEIGHT - 18],
      ],
      featureCollection(antarcticFeatures),
    );
    const path = geoPath(projection);

    expect(antarctica).toBeDefined();
    expect(antarcticFeatures.length).toBeGreaterThan(8);
    expect(path.area(antarctica!)).toBeGreaterThan(10_000);
    expect(path.area(antarctica!)).toBeLessThan(WIDTH * HEIGHT * 0.5);
    expect(path.bounds(antarctica!).flat().every(Number.isFinite)).toBe(true);
  });
});

describe("tiny marker geometry", () => {
  it("creates helper dots for projected-small shapes in any scope", () => {
    const projectedSmall = makeFeature("projected-small", square(-5, -5, 10));
    const path = mapPath(0.1);

    expect(tinyMarkerForFeature(projectedSmall, path, countryScope)).toEqual(
      expect.objectContaining({
        alwaysVisible: false,
        height: expect.any(Number),
        width: expect.any(Number),
        x: expect.any(Number),
        y: expect.any(Number),
      }),
    );
    expect(tinyMarkerForFeature(projectedSmall, path, worldScope)).toEqual(
      expect.objectContaining({
        alwaysVisible: false,
        height: expect.any(Number),
        width: expect.any(Number),
        x: expect.any(Number),
        y: expect.any(Number),
      }),
    );
  });

  it("keeps zero-size geometries as required always-visible helper dots", () => {
    const collapsedPoint = makeFeature("collapsed", {
      type: "Point",
      coordinates: [100, 4],
    });

    const marker = tinyMarkerForFeature(collapsedPoint, mapPath(), worldScope);

    expect(marker).toEqual(
      expect.objectContaining({
        alwaysVisible: true,
        height: 0,
        width: 0,
      }),
    );
  });

  it("does not create helper dots for normal-size country shapes", () => {
    const normal = makeFeature("normal", square(-5, -5, 10));
    const path = mapPath(100);
    const bounds = path.bounds(normal);
    const centroidSpy = vi.spyOn(path, "centroid");

    expect(tinyMarkerForFeature(normal, path, countryScope, bounds)).toBeNull();
    expect(centroidSpy).not.toHaveBeenCalled();
  });

  it("returns null instead of placing a dot for invalid geometry", () => {
    const empty = makeFeature("empty", {
      type: "GeometryCollection",
      geometries: [],
    });

    expect(tinyMarkerForFeature(empty, mapPath(), countryScope)).toBeNull();
  });

  it("filters optional helper dots unless they are explicitly visible", () => {
    const required = {
      id: "required",
      tinyMarker: { alwaysVisible: true, height: 0, width: 0 },
    };
    const optional = {
      id: "optional",
      tinyMarker: { alwaysVisible: false, height: 1, width: 1 },
    };
    const normal = { id: "normal", tinyMarker: null };

    expect(visibleTinyMarkerItems([required, optional, normal], false)).toEqual([
      required,
    ]);
    expect(visibleTinyMarkerItems([required, optional, normal], true)).toEqual([
      required,
      optional,
      normal,
    ]);
  });

  it("gates broad-scope helper dots by zoom and viewport", () => {
    const required = {
      bounds: [
        [1000, 1000],
        [1000, 1000],
      ] as [[number, number], [number, number]],
      id: "required",
      tinyMarker: { alwaysVisible: true, height: 0, width: 0 },
    };
    const geographicTiny = {
      bounds: [
        [200, 200],
        [202, 202],
      ] as [[number, number], [number, number]],
      id: "geographic-tiny",
      tinyMarker: { alwaysVisible: false, height: 2, width: 2 },
    };
    const visible = {
      bounds: [
        [10, 10],
        [12, 12],
      ] as [[number, number], [number, number]],
      id: "visible",
      tinyMarker: {
        alwaysVisible: false,
        height: 2,
        viewportGated: true,
        width: 2,
      },
    };
    const offscreen = {
      bounds: [
        [2000, 2000],
        [2002, 2002],
      ] as [[number, number], [number, number]],
      id: "offscreen",
      tinyMarker: {
        alwaysVisible: false,
        height: 2,
        viewportGated: true,
        width: 2,
      },
    };
    const viewportBounds = viewportBoundsForTransform({ k: 4, x: 0, y: 0 }, 0);

    expect(
      visibleTinyMarkerItems([required, geographicTiny, visible, offscreen], true, {
        viewportBounds,
        zoomScale: 2,
      }),
    ).toEqual([required, geographicTiny]);
    expect(
      visibleTinyMarkerItems([required, geographicTiny, visible, offscreen], true, {
        viewportBounds,
        zoomScale: 4,
      }),
    ).toEqual([required, geographicTiny, visible]);
  });

  it("prioritizes the least clickable visible markers without spending slots offscreen", () => {
    const fragmented = {
      bounds: [
        [0, 0],
        [30, 20],
      ] as [[number, number], [number, number]],
      id: "fragmented",
      tinyMarker: {
        alwaysVisible: false,
        height: 20,
        projectedArea: 1,
        viewportGated: true,
        width: 30,
        x: 10,
        y: 10,
      },
    };
    const compact = {
      bounds: [
        [20, 20],
        [21, 21],
      ] as [[number, number], [number, number]],
      id: "compact",
      tinyMarker: {
        alwaysVisible: false,
        height: 1,
        projectedArea: 10,
        viewportGated: true,
        width: 1,
        x: 20,
        y: 20,
      },
    };
    const broadButOffscreen = {
      bounds: [
        [0, 0],
        [1000, 1000],
      ] as [[number, number], [number, number]],
      id: "offscreen-centroid",
      tinyMarker: {
        alwaysVisible: false,
        height: 1000,
        projectedArea: 1,
        viewportGated: true,
        width: 1000,
        x: 900,
        y: 900,
      },
    };

    expect(
      visibleTinyMarkerItems(
        [compact, broadButOffscreen, fragmented],
        true,
        {
          maxVisible: 1,
          viewportBounds: [
            [0, 0],
            [100, 100],
          ],
          zoomScale: 4,
        },
      ),
    ).toEqual([fragmented]);
  });

  it("hides optional helper dots once zoom makes the feature readable", () => {
    expect(tinyScreenSize({ width: 10, height: 10 }, 1)).toBe(true);
    expect(tinyScreenSize({ width: 10, height: 10 }, 10)).toBe(false);
    expect(tinyScreenSize({ width: 100, height: 0.001 }, 100)).toBe(true);
    expect(
      tinyScreenSize(
        { width: 30, height: 20, projectedArea: 1 },
        1,
      ),
    ).toBe(true);
    expect(
      tinyScreenSize(
        { width: 30, height: 20, projectedArea: 300 },
        1,
      ),
    ).toBe(false);
  });

  it("smoothly scales helper dots while preserving a generous hit target", () => {
    expect(tinyMarkerRadius({ width: 1, height: 1 }, 1)).toBeCloseTo(8.983);
    expect(tinyMarkerRadius({ width: 1, height: 1 }, 4)).toBeCloseTo(2.183);
    expect(tinyMarkerRadius({ width: 10, height: 10 }, 1)).toBeCloseTo(7.636);

    const beforeOldBreakpoint =
      tinyMarkerRadius({ width: 1, height: 1 }, 4.9) * 4.9;
    const afterOldBreakpoint =
      tinyMarkerRadius({ width: 1, height: 1 }, 5.1) * 5.1;
    expect(Math.abs(beforeOldBreakpoint - afterOldBreakpoint)).toBeLessThan(0.1);
    expect(afterOldBreakpoint).toBeGreaterThan(8.5);

    expect(tinyMarkerHitRadius(1)).toBe(8);
    expect(tinyMarkerHitRadius(4)).toBe(2);
    expect(tinyMarkerHitRadius(4, 0.5)).toBe(4);
    expect(tinyMarkerOpacity({ width: 1, height: 1 }, 1)).toBeCloseTo(0.96, 2);
    expect(tinyMarkerOpacity({ width: 10, height: 10 }, 1)).toBeCloseTo(0.924);
  });

  it("keeps fragmented archipelagos assisted until their land is clickable", () => {
    const lakshadweep = allFeatures.find(
      (feature) => feature.properties.name === "Lakshadweep",
    );
    expect(lakshadweep).toBeTruthy();

    const path = geoPath(
      geoEqualEarth().fitExtent(
        [
          [18, 18],
          [WIDTH - 18, HEIGHT - 18],
        ],
        featureCollection(allFeatures),
      ),
    );
    const marker = tinyMarkerForFeature(lakshadweep!, path, worldScope);
    expect(marker).toBeTruthy();

    const zoomAtTwentyPixelBounds =
      20 / Math.max(marker!.width, marker!.height);
    expect(tinyScreenSize(marker!, zoomAtTwentyPixelBounds)).toBe(true);
    expect(
      tinyMarkerRadius(marker!, zoomAtTwentyPixelBounds) *
        zoomAtTwentyPixelBounds,
    ).toBeGreaterThan(8);
  });

  it("focuses tiny features around the helper dot at the minimum tiny zoom", () => {
    const feature = makeFeature("tiny-focus", square(0, 0, 1));
    const item: PathDatum = {
      bounds: [
        [10, 20],
        [11, 21],
      ],
      d: "M0,0",
      feature,
      id: feature.properties.id,
      style: {},
      tinyMarker: {
        alwaysVisible: true,
        height: 1,
        width: 1,
        x: 120,
        y: 80,
      },
    };

    const transform = focusTransformForItem(item);

    expect(transform.k).toBeGreaterThanOrEqual(FOCUS_TINY_MIN_ZOOM);
    expect(transform.x).toBeCloseTo(WIDTH / 2 - item.tinyMarker.x * transform.k);
    expect(transform.y).toBeCloseTo(HEIGHT / 2 - item.tinyMarker.y * transform.k);
  });

  it("treats tiny but drawable Seychelles districts as optional helper dots", () => {
    const seychelles = allFeatures.filter(
      (feature) => feature.properties.countryCode === "SYC",
    );
    const takamaka = seychelles.find(
      (feature) => feature.properties.name === "Takamaka",
    );
    expect(takamaka).toBeTruthy();

    const path = geoPath(
      geoMercator().fitExtent(
        [
          [18, 18],
          [WIDTH - 18, HEIGHT - 18],
        ],
        featureCollection(seychelles),
      ),
    );
    const marker = tinyMarkerForFeature(
      takamaka!,
      path,
      { kind: "country", value: "SYC" },
    );

    expect(marker).toEqual(
      expect.objectContaining({
        alwaysVisible: false,
        height: expect.any(Number),
        width: expect.any(Number),
      }),
    );
    expect(marker?.width).toBeGreaterThan(0);
    expect(marker?.height).toBeGreaterThan(0);
  });
});

describe("country outline geometry", () => {
  it("keeps cross-country edges and removes same-country subdivision edges", () => {
    const left = makeFeature("left", square(0, 0, 1));
    const middle = makeFeature("middle", square(1, 0, 1));
    const right = makeFeature("right", square(2, 0, 1), "OTH");

    const outlinePath = countryOutlinePathForFeatures(
      [left, middle, right],
      geoPath(),
    );

    expect(outlinePath).not.toContain("M1,0L1,1");
    expect(outlinePath).toContain("M2,0L2,1");
  });

  it("returns no outline instead of throwing for malformed coordinates", () => {
    const malformed = makeFeature("malformed", {
      type: "Polygon",
      coordinates: [[[0, 0], null, [1, 1], [0, 0]]],
    } as unknown as Geometry);

    expect(countryOutlinePathForFeatures([malformed], geoPath())).toBe("");
  });

  it("ignores null geometries while building the remaining outline", () => {
    const nullGeometry = makeFeature(
      "null-geometry",
      null as unknown as Geometry,
    );
    const valid = makeFeature("valid", square(0, 0, 1));

    expect(countryOutlinePathForFeatures([nullGeometry, valid], geoPath())).toBe(
      "M0,0L1,0M1,0L1,1M1,1L0,1M0,1L0,0",
    );
  });
});
