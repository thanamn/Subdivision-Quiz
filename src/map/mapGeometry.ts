import { geoArea, geoPath } from "d3-geo";
import { zoomIdentity } from "d3-zoom";
import type {
  FeatureCollection,
  Geometry,
  MultiLineString,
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
  TINY_MARKER_HIT_SCREEN_RADIUS,
  TINY_MARKER_MIN_SCREEN_RADIUS,
  TINY_CLICKABLE_MIN_AREA,
  TINY_CLICKABLE_MIN_MAX_SIDE,
  TINY_CLICKABLE_MIN_SIDE,
  TINY_PROJECTED_MAX_AREA,
  TINY_PROJECTED_MAX_SIDE,
  TINY_PROJECTED_MIN_SIDE,
  VIEWPORT_TINY_MARKER_LIMIT,
  VIEWPORT_TINY_MARKER_MIN_ZOOM,
  VIEWPORT_TINY_MARKER_PADDING,
  WIDTH,
} from "./mapConstants";
import type { HintBox, PathDatum, TinyMarkerVisibilityItem } from "./mapTypes";

type Bounds = [[number, number], [number, number]];

type TinyMarkerViewportOptions = {
  maxVisible?: number;
  minZoom?: number;
  screenScale?: number;
  viewportBounds: Bounds;
  zoomScale: number;
};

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
  viewportOptions?: TinyMarkerViewportOptions,
) {
  const requiredMarkers = markerData.filter(
    (item) => item.tinyMarker?.alwaysVisible,
  );

  if (!showOptionalTinyMarkers) {
    return requiredMarkers;
  }

  if (!viewportOptions) {
    return markerData;
  }

  const maxVisible = viewportOptions.maxVisible ?? VIEWPORT_TINY_MARKER_LIMIT;
  const canShowViewportGatedMarkers =
    viewportOptions.zoomScale >=
    (viewportOptions.minZoom ?? VIEWPORT_TINY_MARKER_MIN_ZOOM);
  const optionalMarkers = markerData
    .filter(
      (item) =>
        item.tinyMarker &&
        !item.tinyMarker.alwaysVisible &&
        tinyScreenSize(
          item.tinyMarker,
          viewportOptions.zoomScale,
          viewportOptions.screenScale,
        ) &&
        (!item.tinyMarker.viewportGated ||
          (canShowViewportGatedMarkers &&
            markerIntersectsViewport(item, viewportOptions.viewportBounds))),
    )
    .sort(
      (a, b) =>
        tinyMarkerPriority(
          a,
          viewportOptions.zoomScale,
          viewportOptions.screenScale,
        ) -
        tinyMarkerPriority(
          b,
          viewportOptions.zoomScale,
          viewportOptions.screenScale,
        ),
    )
    .slice(0, Math.max(0, maxVisible));

  return [...requiredMarkers, ...optionalMarkers];
}

function tinyMarkerPriority(
  item: TinyMarkerVisibilityItem,
  zoomScale: number,
  screenScale = 1,
) {
  const marker = item.tinyMarker;
  return marker
    ? tinyClickabilityProgress(marker, zoomScale, screenScale)
    : Number.POSITIVE_INFINITY;
}

function markerIntersectsViewport(
  item: TinyMarkerVisibilityItem,
  viewportBounds: Bounds,
) {
  const marker = item.tinyMarker;
  if (
    marker &&
    Number.isFinite(marker.x) &&
    Number.isFinite(marker.y)
  ) {
    return (
      marker.x! >= viewportBounds[0][0] &&
      marker.x! <= viewportBounds[1][0] &&
      marker.y! >= viewportBounds[0][1] &&
      marker.y! <= viewportBounds[1][1]
    );
  }

  return Boolean(item.bounds && boundsIntersect(item.bounds, viewportBounds));
}

function boundsIntersect(bounds: Bounds, viewportBounds: Bounds) {
  return (
    bounds[1][0] >= viewportBounds[0][0] &&
    bounds[0][0] <= viewportBounds[1][0] &&
    bounds[1][1] >= viewportBounds[0][1] &&
    bounds[0][1] <= viewportBounds[1][1]
  );
}

export function viewportBoundsForTransform(
  transform: { k: number; x: number; y: number },
  padding = VIEWPORT_TINY_MARKER_PADDING,
): Bounds {
  return [
    [(-transform.x - padding) / transform.k, (-transform.y - padding) / transform.k],
    [
      (WIDTH - transform.x + padding) / transform.k,
      (HEIGHT - transform.y + padding) / transform.k,
    ],
  ];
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

function tinyProjectedSize(
  bounds: [[number, number], [number, number]],
  projectedArea: number,
) {
  const width = bounds[1][0] - bounds[0][0];
  const height = bounds[1][1] - bounds[0][1];
  const maxSide = Math.max(width, height);
  const minSide = Math.min(width, height);

  return (
    maxSide < TINY_PROJECTED_MAX_SIDE ||
    projectedArea < TINY_PROJECTED_MAX_AREA ||
    minSide < TINY_PROJECTED_MIN_SIDE
  );
}

function projectedAreaForSize(size: {
  height: number;
  projectedArea?: number;
  width: number;
}) {
  return Number.isFinite(size.projectedArea)
    ? Math.max(0, size.projectedArea!)
    : Math.max(0, size.width * size.height);
}

function tinyScreenMetrics(
  size: { height: number; projectedArea?: number; width: number },
  zoomScale: number,
  screenScale = 1,
) {
  const renderedScale = zoomScale * screenScale;
  const width = size.width * renderedScale;
  const height = size.height * renderedScale;

  return {
    area: projectedAreaForSize(size) * renderedScale ** 2,
    maxSide: Math.max(width, height),
    minSide: Math.min(width, height),
  };
}

function tinyClickabilityProgress(
  size: { height: number; projectedArea?: number; width: number },
  zoomScale: number,
  screenScale = 1,
) {
  const { area, maxSide, minSide } = tinyScreenMetrics(
    size,
    zoomScale,
    screenScale,
  );

  return clamp(
    Math.min(
      area / TINY_CLICKABLE_MIN_AREA,
      maxSide / TINY_CLICKABLE_MIN_MAX_SIDE,
      minSide / TINY_CLICKABLE_MIN_SIDE,
    ),
    0,
    1,
  );
}

export function tinyScreenSize(
  size: { height: number; projectedArea?: number; width: number },
  zoomScale: number,
  screenScale = 1,
) {
  const { area, maxSide, minSide } = tinyScreenMetrics(
    size,
    zoomScale,
    screenScale,
  );

  return (
    maxSide < TINY_CLICKABLE_MIN_MAX_SIDE ||
    area < TINY_CLICKABLE_MIN_AREA ||
    minSide < TINY_CLICKABLE_MIN_SIDE
  );
}

export function tinyMarkerRadius(
  size: { height: number; projectedArea?: number; width: number },
  zoomScale: number,
  screenScale = 1,
) {
  const progress = tinyClickabilityProgress(size, zoomScale, screenScale);
  const screenRadius =
    TINY_MARKER_MAX_SCREEN_RADIUS -
    (TINY_MARKER_MAX_SCREEN_RADIUS - TINY_MARKER_MIN_SCREEN_RADIUS) *
      progress;

  return screenRadius / (zoomScale * screenScale);
}

export function tinyMarkerHitRadius(zoomScale: number, screenScale = 1) {
  return TINY_MARKER_HIT_SCREEN_RADIUS / (zoomScale * screenScale);
}

export function tinyMarkerOpacity(
  size: { height: number; projectedArea?: number; width: number },
  zoomScale: number,
  screenScale = 1,
) {
  return 0.96 - tinyClickabilityProgress(size, zoomScale, screenScale) * 0.08;
}

export function tinyMarkerForFeature(
  feature: SubdivisionFeature,
  path: ReturnType<typeof geoPath>,
  scope: Scope,
  precomputedBounds?: Bounds,
) {
  const bounds = precomputedBounds ?? path.bounds(feature);
  const width = bounds[1][0] - bounds[0][0];
  const height = bounds[1][1] - bounds[0][1];
  if (![width, height].every(Number.isFinite)) {
    return null;
  }

  const geographicArea = geoArea(feature);
  const projectedArea = path.area(feature);
  if (!Number.isFinite(projectedArea)) {
    return null;
  }
  const collapsedGeometry =
    geographicArea < COLLAPSED_GEOGRAPHIC_AREA && (width === 0 || height === 0);
  const geographicallyTiny = geographicArea < TINY_GEOGRAPHIC_AREA;
  const projectedTiny = tinyProjectedSize(bounds, projectedArea);
  if (!projectedTiny && !geographicallyTiny) {
    return null;
  }

  const centroid = path.centroid(feature);
  if (!isFinitePoint(centroid)) {
    return null;
  }

  return {
    alwaysVisible: collapsedGeometry,
    geographicallyTiny,
    height,
    projectedArea,
    viewportGated: scope.kind !== "country",
    width,
    x: centroid[0],
    y: centroid[1],
  };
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

export function focusTransformForItem(item: PathDatum) {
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
    (WIDTH - FOCUS_PADDING_X * 2) / width,
    (HEIGHT - FOCUS_PADDING_Y * 2) / height,
  );
  const scale = clamp(
    item.tinyMarker
      ? Math.max(fitScale, FOCUS_TINY_MIN_ZOOM)
      : fitScale,
    FOCUS_MIN_ZOOM,
    FOCUS_MAX_ZOOM,
  );
  const x = WIDTH / 2 - centerX * scale;
  const y = HEIGHT / 2 - centerY * scale;

  return zoomIdentity.translate(x, y).scale(scale);
}

export function focusTransformForBounds(
  bounds: [[number, number], [number, number]],
  minimumZoom = VIEWPORT_TINY_MARKER_MIN_ZOOM,
) {
  const width = Math.max(bounds[1][0] - bounds[0][0], 1);
  const height = Math.max(bounds[1][1] - bounds[0][1], 1);
  const centerX = (bounds[0][0] + bounds[1][0]) / 2;
  const centerY = (bounds[0][1] + bounds[1][1]) / 2;
  const fitScale = Math.min(
    (WIDTH - FOCUS_PADDING_X * 2) / width,
    (HEIGHT - FOCUS_PADDING_Y * 2) / height,
  );
  const scale = clamp(fitScale, minimumZoom, FOCUS_MAX_ZOOM);

  return zoomIdentity
    .translate(WIDTH / 2 - centerX * scale, HEIGHT / 2 - centerY * scale)
    .scale(scale);
}
