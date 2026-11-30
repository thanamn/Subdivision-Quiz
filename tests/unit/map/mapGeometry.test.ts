import { geoMercator, geoPath } from "d3-geo";
import { describe, expect, it } from "vitest";
import type { Geometry } from "geojson";
import type { Scope, SubdivisionFeature } from "../../../src/domain/types";
import topology from "../../../public/data/admin1.topo.json";
import countryRegions from "../../../public/data/country-regions.json";
import { loadAdmin1Topology } from "../../../src/geo/topology";
import type { CountryRegionLookup } from "../../../src/geo/topologyTypes";
import {
  centralLongitude,
  countryOutlinePathForFeatures,
  featureCollection,
  focusTransformForItem,
  tinyMarkerForFeature,
  tinyMarkerOpacity,
  tinyMarkerRadius,
  tinyScreenSize,
  visibleTinyMarkerItems,
} from "../../../src/map/mapGeometry";
import { FOCUS_TINY_MIN_ZOOM, WIDTH, HEIGHT } from "../../../src/map/mapConstants";
import type { PathDatum } from "../../../src/map/mapTypes";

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

describe("tiny marker geometry", () => {
  it("creates country-scope helper dots for projected-small shapes only", () => {
    const projectedSmall = makeFeature("projected-small", square(-5, -5, 10));
    const path = mapPath(0.1);

    const marker = tinyMarkerForFeature(projectedSmall, path, countryScope);

    expect(marker).toEqual(
      expect.objectContaining({
        alwaysVisible: false,
        height: expect.any(Number),
        width: expect.any(Number),
        x: expect.any(Number),
        y: expect.any(Number),
      }),
    );
    expect(tinyMarkerForFeature(projectedSmall, path, worldScope)).toBeNull();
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

  it("always marks an atoll country whose largest island is tiny", () => {
    const atollRing = (left: number, bottom: number) => [
      [left, bottom],
      [left, bottom + 0.01],
      [left + 0.01, bottom + 0.01],
      [left + 0.01, bottom],
      [left, bottom],
    ];
    const atoll = makeFeature("atoll", {
      type: "MultiPolygon",
      coordinates: [[atollRing(0, 0)], [atollRing(60, 40)]],
    });

    const marker = tinyMarkerForFeature(atoll, mapPath(), countryScope);

    expect(marker).toEqual(
      expect.objectContaining({
        alwaysVisible: true,
        height: expect.any(Number),
        width: expect.any(Number),
      }),
    );
    // The anchor is the largest island, not the ocean-wide bounding box.
    expect(marker?.height).toBeLessThan(1);
    expect(marker?.width).toBeLessThan(1);
  });

  it("does not create helper dots for normal-size country shapes", () => {
    const normal = makeFeature("normal", square(-5, -5, 10));

    expect(tinyMarkerForFeature(normal, mapPath(100), countryScope)).toBeNull();
  });

  it("returns null instead of placing a dot for invalid geometry", () => {
    const empty = makeFeature("empty", {
      type: "GeometryCollection",
      geometries: [],
    });

    expect(tinyMarkerForFeature(empty, mapPath(), countryScope)).toBeNull();
  });

  it("filters optional helper dots unless they are explicitly visible", () => {
    const required = { id: "required", tinyMarker: { alwaysVisible: true } };
    const optional = { id: "optional", tinyMarker: { alwaysVisible: false } };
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

  it("hides optional helper dots once zoom makes the feature readable", () => {
    expect(tinyScreenSize({ width: 10, height: 10 }, 1)).toBe(true);
    expect(tinyScreenSize({ width: 10, height: 10 }, 10)).toBe(false);
    expect(tinyScreenSize({ width: 100, height: 0.001 }, 100)).toBe(true);
  });

  it("scales helper-dot radius and opacity by on-screen size", () => {
    expect(tinyMarkerRadius({ width: 1, height: 1 }, 1)).toBe(8);
    expect(tinyMarkerRadius({ width: 1, height: 1 }, 4)).toBe(2);
    expect(tinyMarkerRadius({ width: 10, height: 10 }, 1)).toBeCloseTo(4.2);

    expect(tinyMarkerOpacity({ width: 1, height: 1 }, 1)).toBe(0.95);
    expect(tinyMarkerOpacity({ width: 10, height: 10 }, 1)).toBe(0.85);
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
    expect(seychelles.length).toBeGreaterThan(20);

    const path = geoPath(
      geoMercator().fitExtent(
        [
          [18, 18],
          [WIDTH - 18, HEIGHT - 18],
        ],
        featureCollection(seychelles),
      ),
    );
    const markers = seychelles
      .map((feature) => tinyMarkerForFeature(feature, path, { kind: "country", value: "SYC" }))
      .filter((marker) => marker !== null);
    const optional = markers.filter((marker) => marker?.alwaysVisible === false);

    // some districts are tiny but still drawn, so they only get an optional helper dot
    expect(optional.length).toBeGreaterThan(0);
    for (const marker of optional) {
      expect(marker?.width).toBeGreaterThan(0);
      expect(marker?.height).toBeGreaterThan(0);
    }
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

// d3 reads a ring as the area on its right, so spherical tests need clockwise rings
function clockwise(left: number, bottom: number, size: number): Geometry {
  return {
    type: "Polygon",
    coordinates: [
      [
        [left, bottom],
        [left, bottom + size],
        [left + size, bottom + size],
        [left + size, bottom],
        [left, bottom],
      ],
    ],
  };
}

describe("centralLongitude", () => {
  it("puts the antimeridian cut in the widest empty stretch of longitude", () => {
    // Fiji-like spread: islands both sides of 180 degrees, nothing near 0
    const pacific = [
      makeFeature("a", clockwise(170, -20, 2)),
      makeFeature("b", clockwise(178, -18, 2)),
      makeFeature("c", clockwise(-178, -15, 2)),
      makeFeature("d", clockwise(-170, -14, 2)),
    ];
    const center = centralLongitude(pacific);

    // around 180 degrees, whichever side of the cut it is written on
    const wrapped = (center + 360) % 360;
    expect(wrapped).toBeGreaterThan(170);
    expect(wrapped).toBeLessThan(190);
    expect(centralLongitude([makeFeature("e", clockwise(10, 40, 4))])).toBeCloseTo(12, 0);
  });

  it("is zero for the world's usual spread and safe for an empty list", () => {
    expect(centralLongitude([])).toBe(0);
    const spread = [-150, -60, 0, 60, 150].map((left, index) =>
      makeFeature(`w${index}`, clockwise(left, 0, 4)),
    );
    expect(Math.abs(centralLongitude(spread))).toBeLessThan(90);
  });
});

describe("helper dots for small units in wider scopes", () => {
  it("marks a unit that is tiny on screen even though it is not geographically tiny", () => {
    const continent = makeFeature("continent", clockwise(110, -40, 45), "AAA");
    const islands = makeFeature("islands", clockwise(73, -54, 0.5), "BBB");
    const path = geoPath(
      geoMercator().fitExtent(
        [
          [18, 18],
          [WIDTH - 18, HEIGHT - 18],
        ],
        featureCollection([continent, islands]),
      ),
    );
    const scope: Scope = { kind: "collection", value: "australia-and-territories" };

    expect(tinyMarkerForFeature(continent, path, scope)).toBeNull();
    expect(tinyMarkerForFeature(islands, path, scope)).toEqual(
      expect.objectContaining({ alwaysVisible: false }),
    );
  });

  it("leaves the world map to the geographic cut-off", () => {
    const small = makeFeature("small", clockwise(10, 40, 0.5));
    const path = geoPath(
      geoMercator().fitExtent(
        [
          [18, 18],
          [WIDTH - 18, HEIGHT - 18],
        ],
        featureCollection([makeFeature("wide", clockwise(-170, -50, 300), "BBB"), small]),
      ),
    );

    expect(tinyMarkerForFeature(small, path, { kind: "world", value: "world" })).toBeNull();
  });
});
