import { describe, expect, it } from "vitest";
import type { SubdivisionFeature } from "../../../src/domain/types";
import type { PathDatum } from "../../../src/map/mapTypes";
import { tinyMarkerNavigationGuides } from "../../../src/map/tinyMarkerOverviewPolicy";

function feature(id: string, countryCode: string): SubdivisionFeature {
  return {
    type: "Feature",
    id,
    geometry: { type: "Point", coordinates: [0, 0] },
    properties: {
      adm1Code: id,
      aliases: [id],
      colorIndex: 0,
      country: countryCode,
      countryCode,
      id,
      localNames: [],
      name: id,
      nativeNames: [],
      region: "Test Region",
      subregion: "Test Subregion",
      type: "Subdivision",
      typeEn: "Subdivision",
    },
  };
}

function markerItem(
  id: string,
  countryCode: string,
  geographicallyTiny: boolean,
  bounds: [[number, number], [number, number]] = [
    [0, 0],
    [1, 1],
  ],
): PathDatum {
  return {
    bounds,
    d: "M0,0",
    feature: feature(id, countryCode),
    id,
    style: {},
    tinyMarker: {
      alwaysVisible: false,
      geographicallyTiny,
      height: 1,
      width: 1,
      x: 0,
      y: 0,
    },
  };
}

describe("tiny marker overview policy", () => {
  it("groups nearby remote islands into one navigation guide", () => {
    const guides = tinyMarkerNavigationGuides([
      markerItem("ASM-4999", "ASM", true),
      markerItem("ASM-5000", "ASM", true, [[2, 2], [3, 3]]),
      markerItem("ASM-5001", "ASM", true, [[4, 4], [5, 5]]),
    ]);

    expect(guides).toEqual([
      expect.objectContaining({ id: "american-samoa-outliers" }),
    ]);
  });

  it("does not infer guides from country size or subdivision count", () => {
    const guides = tinyMarkerNavigationGuides([
      markerItem("SYC-1", "SYC", true),
      markerItem("SYC-2", "SYC", true),
      markerItem("HKG-5154", "HKG", true),
      markerItem("LIE-4895", "LIE", true),
    ]);

    expect(guides).toEqual([]);
  });

  it("leaves debated mainland and base locations behind contextual zoom", () => {
    const guides = tinyMarkerNavigationGuides([
      markerItem("GRL-2738", "GRL", true),
      markerItem("USG+00?", "USG", true),
      markerItem("ESP-5815", "ESP", true),
      markerItem("ESP-5835", "ESP", true),
    ]);

    expect(guides).toEqual([]);
  });
});
