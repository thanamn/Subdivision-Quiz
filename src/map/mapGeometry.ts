import { geoArea, geoCentroid, geoPath } from "d3-geo";
import { zoomIdentity } from "d3-zoom";
import type {
  Feature,
  FeatureCollection,
  Geometry,
  MultiLineString,
  Polygon,
  Position,
} from "geojson";
import type { Scope, SubdivisionFeature } from "../domain/types";
import {
  COLLAPSED_GEOGRAPHIC_AREA,
  FOCUS_MAX_ZOOM,
  FOCUS_MIN_ZOOM,
  FOCUS_PADDING_X,
  FOCUS_PADDING_Y,
  FOCUS_TINY_MIN_ZOOM,
  HEIGHT,
  TINY_GEOGRAPHIC_AREA,
  TINY_MARKER_MAX_SCREEN_RADIUS,
  TINY_MARKER_MIN_SCREEN_RADIUS,
  TINY_PROJECTED_MAX_AREA,
  TINY_PROJECTED_MAX_SIDE,
  TINY_PROJECTED_MIN_SIDE,
  TINY_ZOOM_AREA_DECAY,
  TINY_ZOOM_MAX_AREA_FLOOR,
  TINY_ZOOM_MAX_SIDE_FLOOR,
  TINY_ZOOM_MIN_SIDE_DECAY,
  TINY_ZOOM_MIN_SIDE_FLOOR,
  TINY_ZOOM_SIDE_DECAY,
  WIDTH,
} from "./mapConstants";
import type { HintBox, PathDatum, TinyMarkerVisibilityItem } from "./mapTypes";

/**
 * The longitude to put in the middle of the map. The antimeridian cut goes through the
 * widest empty stretch of longitude between the features, so a region that spans it
 * (Oceania, the Pacific territories, Russia's far east) stays in one piece instead of
 * landing at both edges of the map.
 */
export function centralLongitude(features: SubdivisionFeature[]) {
  const longitudes = features
    .map((feature) => geoCentroid(feature)[0])
    .filter((longitude) => Number.isFinite(longitude))
    .sort((a, b) => a - b);
  if (longitudes.length < 2) {
    return longitudes[0] ?? 0;
  }

  let widestGap = -1;
  let cutLongitude = 180;
  longitudes.forEach((longitude, index) => {
    const next = index + 1 < longitudes.length ? longitudes[index + 1] : longitudes[0] + 360;
    const gap = next - longitude;
    if (gap > widestGap) {
      widestGap = gap;
      cutLongitude = longitude + gap / 2;
    }
  });
  let center = cutLongitude + 180;
  while (center > 180) {
    center -= 360;
  }
  return center;
}

export function featureCollection(features: SubdivisionFeature[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features,
  };
}

export function nativeNameText(feature: SubdivisionFeature) {
  return feature.properties.nativeNames
    .filter((nativeName) => nativeName.display !== false)
    .map((nativeName) => nativeName.name)
    .join(" / ");
}

export function visibleTinyMarkerItems<T extends TinyMarkerVisibilityItem>(
  markerData: T[],
  showOptionalTinyMarkers: boolean,
) {
  return showOptionalTinyMarkers
    ? markerData
    : markerData.filter((item) => item.tinyMarker?.alwaysVisible);
}

type OutlineEdge = {
  count: number;
  countries: Set<string>;
  end: [number, number];
  start: [number, number];
};

const MAX_COUNTRY_OUTLINE_SEGMENTS = 60000;

function coordinateKey(point: [number, number]) {
  return `${point[0]},${point[1]}`;
}

function edgeKey(start: [number, number], end: [number, number]) {
  const startKey = coordinateKey(start);
  const endKey = coordinateKey(end);

  return startKey < endKey ? `${startKey}|${endKey}` : `${endKey}|${startKey}`;
}

function coordinatePair(position: Position | unknown): [number, number] | null {
  if (!Array.isArray(position)) {
    return null;
  }

  const [x, y] = position;

  return Number.isFinite(x) && Number.isFinite(y) ? [x, y] : null;
}

function geometryRings(geometry: Geometry | null | undefined): Position[][] {
  if (!geometry) {
    return [];
  }

  if (geometry.type === "Polygon" && Array.isArray(geometry.coordinates)) {
    return geometry.coordinates.filter(Array.isArray);
  }

  if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
    return geometry.coordinates
      .filter(Array.isArray)
      .flat()
      .filter(Array.isArray);
  }

  return [];
}

export function countryOutlinePathForFeatures(
  features: SubdivisionFeature[],
  path: ReturnType<typeof geoPath>,
) {
  try {
    const edges = new Map<string, OutlineEdge>();

    features.forEach((feature) => {
      geometryRings(feature.geometry).forEach((ring) => {
        const points = ring.map(coordinatePair);
        if (points.some((point) => !point)) {
          return;
        }

        for (let index = 0; index < ring.length - 1; index += 1) {
          const start = points[index];
          const end = points[index + 1];
          if (!start || !end || coordinateKey(start) === coordinateKey(end)) {
            continue;
          }

          const key = edgeKey(start, end);
          const edge = edges.get(key) || {
            count: 0,
            countries: new Set<string>(),
            end,
            start,
          };

          edge.count += 1;
          edge.countries.add(feature.properties.countryCode);
          edges.set(key, edge);
        }
      });
    });

    const outlineSegments = Array.from(edges.values())
      .filter((edge) => edge.count === 1 || edge.countries.size > 1)
      .map((edge) => [edge.start, edge.end]);

    if (
      !outlineSegments.length ||
      outlineSegments.length > MAX_COUNTRY_OUTLINE_SEGMENTS
    ) {
      return "";
    }

    const outline: MultiLineString = {
      type: "MultiLineString",
      coordinates: outlineSegments,
    };

    return path(outline) || "";
  } catch {
    return "";
  }
}

function isFinitePoint(point: [number, number]) {
  return point.every(Number.isFinite);
}

function tinyProjectedSize(bounds: [[number, number], [number, number]]) {
  const width = bounds[1][0] - bounds[0][0];
  const height = bounds[1][1] - bounds[0][1];
  const area = width * height;
  const maxSide = Math.max(width, height);
  const minSide = Math.min(width, height);

  return (
    maxSide < TINY_PROJECTED_MAX_SIDE ||
    area < TINY_PROJECTED_MAX_AREA ||
    minSide < TINY_PROJECTED_MIN_SIDE
  );
}

export function tinyScreenSize(
  size: { height: number; width: number },
  zoomScale: number,
) {
  const width = size.width * zoomScale;
  const height = size.height * zoomScale;
  const area = width * height;
  const maxSide = Math.max(width, height);
  const minSide = Math.min(width, height);
  const maxSideThreshold = Math.max(
    TINY_ZOOM_MAX_SIDE_FLOOR,
    TINY_PROJECTED_MAX_SIDE / zoomScale ** TINY_ZOOM_SIDE_DECAY,
  );
  const areaThreshold = Math.max(
    TINY_ZOOM_MAX_AREA_FLOOR,
    TINY_PROJECTED_MAX_AREA / zoomScale ** TINY_ZOOM_AREA_DECAY,
  );
  const minSideThreshold = Math.max(
    TINY_ZOOM_MIN_SIDE_FLOOR,
    TINY_PROJECTED_MIN_SIDE / zoomScale ** TINY_ZOOM_MIN_SIDE_DECAY,
  );

  return (
    maxSide < maxSideThreshold ||
    area < areaThreshold ||
    minSide < minSideThreshold
  );
}

export function tinyMarkerRadius(
  size: { height: number; width: number },
  zoomScale: number,
) {
  const screenWidth = size.width * zoomScale;
  const screenHeight = size.height * zoomScale;
  const maxSide = Math.max(screenWidth, screenHeight);
  const screenRadius =
    maxSide < TINY_PROJECTED_MIN_SIDE
      ? TINY_MARKER_MAX_SCREEN_RADIUS
      : Math.max(
          TINY_MARKER_MIN_SCREEN_RADIUS,
          Math.min(TINY_MARKER_MAX_SCREEN_RADIUS, maxSide * 0.42),
        );

  return screenRadius / zoomScale;
}

export function tinyMarkerOpacity(
  size: { height: number; width: number },
  zoomScale: number,
) {
  const maxSide = Math.max(size.width * zoomScale, size.height * zoomScale);
  return maxSide < TINY_PROJECTED_MIN_SIDE ? 0.95 : 0.85;
}

type PartAnchor = {
  bounds: [[number, number], [number, number]];
  centroid: [number, number];
  area: number;
};

/**
 * The largest polygon of a MultiPolygon, projected. An atoll country can have a
 * large overall bounding box (so the bbox heuristic says "not tiny") while every
 * individual island is only a few pixels wide.
 */
function largestPartAnchor(
  feature: SubdivisionFeature,
  path: ReturnType<typeof geoPath>,
): PartAnchor | null {
  if (feature.geometry?.type !== "MultiPolygon") {
    return null;
  }

  let best: PartAnchor | null = null;
  for (const coordinates of feature.geometry.coordinates) {
    const part: Feature<Polygon> = {
      type: "Feature",
      properties: {},
      geometry: { type: "Polygon", coordinates },
    };
    const bounds = path.bounds(part);
    const width = bounds[1][0] - bounds[0][0];
    const height = bounds[1][1] - bounds[0][1];
    if (![width, height].every(Number.isFinite)) {
      continue;
    }

    const area = width * height;
    if (!best || area > best.area) {
      const centroid = path.centroid(part);
      if (isFinitePoint(centroid)) {
        best = { bounds, centroid, area };
      }
    }
  }

  return best;
}

export function tinyMarkerForFeature(
  feature: SubdivisionFeature,
  path: ReturnType<typeof geoPath>,
  scope: Scope,
) {
  const centroid = path.centroid(feature);
  if (!isFinitePoint(centroid)) {
    return null;
  }

  const bounds = path.bounds(feature);
  const width = bounds[1][0] - bounds[0][0];
  const height = bounds[1][1] - bounds[0][1];
  if (![width, height].every(Number.isFinite)) {
    return null;
  }

  const geographicArea = geoArea(feature);
  const collapsedGeometry =
    geographicArea < COLLAPSED_GEOGRAPHIC_AREA && (width === 0 || height === 0);
  const geographicallyTiny = geographicArea < TINY_GEOGRAPHIC_AREA;
  // How small a unit looks decides whether it needs a helper dot, in every scope but the
  // world (where thousands of small units would all become candidates). A real island
  // group like Heard Island is far bigger than the "geographically tiny" cut-off yet only
  // a few pixels wide in a map of Australia and its territories.
  const anchor = scope.kind === "country" ? largestPartAnchor(feature, path) : null;
  const largestPartTiny = Boolean(anchor && tinyProjectedSize(anchor.bounds));
  const projectedTiny =
    scope.kind !== "world" &&
    (tinyProjectedSize(bounds) || largestPartTiny);

  return projectedTiny || geographicallyTiny
    ? {
        // In a country view an atoll group made of tiny islands needs a dot that
        // is always present, otherwise the only playable land is a few pixels.
        alwaysVisible: collapsedGeometry || largestPartTiny,
        height: largestPartTiny && anchor ? anchor.bounds[1][1] - anchor.bounds[0][1] : height,
        width: largestPartTiny && anchor ? anchor.bounds[1][0] - anchor.bounds[0][0] : width,
        x: largestPartTiny && anchor ? anchor.centroid[0] : centroid[0],
        y: largestPartTiny && anchor ? anchor.centroid[1] : centroid[1],
      }
    : null;
}

function clamp(value: number, min: number, max: number) {
  if (max < min) {
    return min;
  }

  return Math.min(max, Math.max(min, value));
}

function seededUnit(seed: string) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return (hash >>> 0) / 4294967295;
}

function hintedRange(min: number, max: number, seed: string) {
  return min + (max - min) * seededUnit(seed);
}

export function hintBoxForFeature(
  feature: SubdivisionFeature,
  features: SubdivisionFeature[],
  path: ReturnType<typeof geoPath>,
  hintLevel: number,
): HintBox | null {
  if (hintLevel <= 0) {
    return null;
  }

  const mapBounds = path.bounds(featureCollection(features));
  const targetBounds = path.bounds(feature);
  const mapWidth = mapBounds[1][0] - mapBounds[0][0];
  const mapHeight = mapBounds[1][1] - mapBounds[0][1];
  const targetWidth = targetBounds[1][0] - targetBounds[0][0];
  const targetHeight = targetBounds[1][1] - targetBounds[0][1];

  if (![mapWidth, mapHeight, targetWidth, targetHeight].every(Number.isFinite)) {
    return null;
  }

  const hintRatios = [0.46, 0.25, 0.13];
  const ratio = hintRatios[Math.min(hintLevel, hintRatios.length) - 1];
  const padding = Math.max(6, Math.max(mapWidth, mapHeight) * 0.012);
  const width = Math.min(
    mapWidth,
    Math.max(mapWidth * ratio, targetWidth + padding * 2),
  );
  const height = Math.min(
    mapHeight,
    Math.max(mapHeight * ratio, targetHeight + padding * 2),
  );

  const minX = targetBounds[1][0] - width;
  const maxX = targetBounds[0][0];
  const minY = targetBounds[1][1] - height;
  const maxY = targetBounds[0][1];
  const rawX = hintedRange(minX, maxX, `${feature.properties.id}:x:${hintLevel}`);
  const rawY = hintedRange(minY, maxY, `${feature.properties.id}:y:${hintLevel}`);
  const x = clamp(rawX, mapBounds[0][0], mapBounds[1][0] - width);
  const y = clamp(rawY, mapBounds[0][1], mapBounds[1][1] - height);

  return {
    height,
    width,
    x,
    y,
  };
}

export function focusTransformForItem(
  item: PathDatum,
  viewport: { height: number; width: number } = { height: HEIGHT, width: WIDTH },
) {
  const bounds = item.bounds;
  const width = Math.max(bounds[1][0] - bounds[0][0], 1);
  const height = Math.max(bounds[1][1] - bounds[0][1], 1);
  const centerX = item.tinyMarker
    ? item.tinyMarker.x
    : (bounds[0][0] + bounds[1][0]) / 2;
  const centerY = item.tinyMarker
    ? item.tinyMarker.y
    : (bounds[0][1] + bounds[1][1]) / 2;
  const fitScale = Math.min(
    (viewport.width - FOCUS_PADDING_X * 2) / width,
    (viewport.height - FOCUS_PADDING_Y * 2) / height,
  );
  const scale = clamp(
    item.tinyMarker
      ? Math.max(fitScale, FOCUS_TINY_MIN_ZOOM)
      : fitScale,
    FOCUS_MIN_ZOOM,
    FOCUS_MAX_ZOOM,
  );
  const x = viewport.width / 2 - centerX * scale;
  const y = viewport.height / 2 - centerY * scale;

  return zoomIdentity.translate(x, y).scale(scale);
}
