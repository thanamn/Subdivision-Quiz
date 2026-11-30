import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  CSSProperties,
  MouseEvent,
} from "react";
import { geoEqualEarth, geoMercator, geoPath, geoTransform } from "d3-geo";

import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import { readStorage, writeStorage } from "../app/safeStorage";
import type { SubdivisionFeature } from "../domain/types";
import { MapControls } from "./MapControls";
import {
  CountryCompletionGlowOverlay,
  MapShapes,
  TinyMarkers,
  WrongFlashOverlay,
} from "./MapShapes";
import { MapTooltip } from "./MapTooltip";
import {
  HEIGHT,
  MAP_COLORS,
  MAP_MAX_ZOOM,
  PROJECTION_KEY,
  TINY_MARKERS_KEY,
  WIDTH,
} from "./mapConstants";
import {
  countryOutlinePathForFeatures,
  featureCollection,
  focusTransformForItem,
  hintBoxForFeature,
  nativeNameText,
  centralLongitude,
  tinyMarkerForFeature,
  visibleTinyMarkerItems,
} from "./mapGeometry";
import type { MapProjection, PathDatum, QuizMapProps, TooltipState } from "./mapTypes";

export { visibleTinyMarkerItems } from "./mapGeometry";

function initialTinyMarkersVisible() {
  if (typeof window === "undefined") {
    return false;
  }

  return readStorage(TINY_MARKERS_KEY) === "1";
}

function initialProjection(): MapProjection {
  // Mercator is the default; Equal Earth is the opt-in alternative.
  return readStorage(PROJECTION_KEY) === "equal-earth" ? "equal-earth" : "mercator";
}

/** The world in Mercator reaches infinity at the poles, so it is framed between these latitudes. */
const WORLD_MERCATOR_FRAME = {
  type: "MultiPoint" as const,
  coordinates: [
    [-180, -58],
    [180, 82],
  ],
};

/**
 * Mercator stretches without limit towards the poles, which turns Antarctica (whose outline
 * runs to the pole) into a rectangle covering the whole map. Latitudes are held inside
 * these bounds before projecting, so the continent is simply cut off at the bottom edge.
 */
const MERCATOR_LATITUDE_BOUNDS = { max: 85, min: -82 };
const clampLatitude = geoTransform({
  point(longitude: number, latitude: number) {
    this.stream.point(
      longitude,
      Math.max(MERCATOR_LATITUDE_BOUNDS.min, Math.min(MERCATOR_LATITUDE_BOUNDS.max, latitude)),
    );
  },
});

const BASE_INSET = 18;
const DEFAULT_VIEWPORT = {
  height: HEIGHT,
  insets: { bottom: BASE_INSET, left: BASE_INSET, right: BASE_INSET, top: BASE_INSET },
  width: WIDTH,
};

type MapViewport = typeof DEFAULT_VIEWPORT;

// Floating HUD panels and zoom buttons sit on top of the map, so the projection
// is fitted into whatever space they leave clear.
function measureViewport(shell: HTMLElement): MapViewport | null {
  const width = Math.round(shell.clientWidth);
  const height = Math.round(shell.clientHeight);
  if (!width || !height) {
    return null;
  }

  const shellRect = shell.getBoundingClientRect();
  const stage = shell.closest(".map-stage");
  const insets = { ...DEFAULT_VIEWPORT.insets };
  const isFloating = (element: Element | null | undefined) =>
    Boolean(element) && window.getComputedStyle(element as Element).position === "absolute";

  const topPanel = stage?.querySelector<HTMLElement>(".type-map-hud, .find-map-hud");
  const topBar = topPanel?.querySelector<HTMLElement>(".quiz-bar") ?? topPanel;
  if (topBar && isFloating(topPanel)) {
    insets.top = Math.max(insets.top, Math.round(topBar.getBoundingClientRect().bottom - shellRect.top) + 12);
  }

  const bottomPanel = stage?.querySelector<HTMLElement>(".map-session-hud");
  if (bottomPanel && isFloating(bottomPanel)) {
    insets.bottom = Math.max(
      insets.bottom,
      Math.round(shellRect.bottom - bottomPanel.getBoundingClientRect().top) + 12,
    );
  }

  const controls = shell.querySelector<HTMLElement>(".zoom-controls");
  if (controls) {
    insets.right = Math.max(
      insets.right,
      Math.round(shellRect.right - controls.getBoundingClientRect().left) + 8,
    );
  }

  const fits =
    width - insets.left - insets.right > 160 && height - insets.top - insets.bottom > 160;
  return { height, insets: fits ? insets : DEFAULT_VIEWPORT.insets, width };
}

function sameViewport(a: MapViewport, b: MapViewport) {
  return (
    Math.abs(a.width - b.width) < 8 &&
    Math.abs(a.height - b.height) < 8 &&
    (Object.keys(a.insets) as (keyof MapViewport["insets"])[]).every(
      (side) => Math.abs(a.insets[side] - b.insets[side]) < 8,
    )
  );
}

function preventMapWheelScroll(event: WheelEvent) {
  event.preventDefault();
}

function QuizMap({
  clickable = false,
  completedCountryGlowCodes = [],
  completedCountryGlowRun = 0,
  currentTargetId = null,
  focusFeatureId = null,
  focusRequestNonce = 0,
  features,
  forceTinyMarkers = false,
  guessed,
  hintLevel = 0,
  revealed,
  revealedIds = new Set<string>(),
  wrongFlashId = null,
  wrongIds = new Set<string>(),
  activeId,
  scope,
  onFeatureClick,
  onHover,
}: QuizMapProps) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const handledFocusNonceRef = useRef(0);
  const mapGroupRef = useRef<SVGGElement | null>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const zoomScaleRef = useRef(1);
  const zoomFrameRef = useRef<number | null>(null);
  const [size, setSize] = useState<MapViewport>(DEFAULT_VIEWPORT);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [zoomScale, setZoomScale] = useState(1);
  const [keyboardActiveId, setKeyboardActiveId] = useState<string | null>(null);
  const [tinyMarkersVisible, setTinyMarkersVisible] = useState(
    initialTinyMarkersVisible,
  );

  const [projectionKind, setProjectionKind] = useState<MapProjection>(initialProjection);

  const path = useMemo(() => {
    const projection = projectionKind === "equal-earth" ? geoEqualEarth() : geoMercator();
    if (scope.kind !== "world") {
      projection.rotate([-centralLongitude(features), 0]);
    }
    const frame =
      projectionKind === "mercator" && scope.kind === "world"
        ? WORLD_MERCATOR_FRAME
        : featureCollection(features);

    projection.fitExtent(
      [
        [size.insets.left, size.insets.top],
        [size.width - size.insets.right, size.height - size.insets.bottom],
      ],
      frame as never,
    );

    if (projectionKind === "mercator") {
      return geoPath({
        stream: (sink: never) => clampLatitude.stream(projection.stream(sink)),
      } as never);
    }

    return geoPath(projection);
  }, [features, projectionKind, scope.kind, size]);

  const pathData = useMemo<PathDatum[]>(
    () =>
      features
        .map((feature) => {
          const d = path(feature) || "";
          const bounds = path.bounds(feature);
          return {
            bounds,
            id: feature.properties.id,
            feature,
            d,
            tinyMarker: tinyMarkerForFeature(feature, path, scope),
            style: {
              "--found-fill": MAP_COLORS[feature.properties.colorIndex],
            } as CSSProperties,
          };
        })
        .filter(
          (item) =>
            item.d &&
            item.bounds.flat().every((value) => Number.isFinite(value)),
        ),
    [features, path, scope],
  );
  const tinyMarkerData = useMemo(
    () => pathData.filter((item) => item.tinyMarker),
    [pathData],
  );
  const optionalTinyMarkerData = useMemo(
    () => tinyMarkerData.filter((item) => !item.tinyMarker?.alwaysVisible),
    [tinyMarkerData],
  );
  const requiredTinyMarkerData = useMemo(
    () => tinyMarkerData.filter((item) => item.tinyMarker?.alwaysVisible),
    [tinyMarkerData],
  );
  const hasOptionalTinyMarkers = optionalTinyMarkerData.length > 0;
  const effectiveTinyMarkersVisible = tinyMarkersVisible || forceTinyMarkers;
  const visibleTinyMarkerData = useMemo(
    () => visibleTinyMarkerItems(tinyMarkerData, effectiveTinyMarkersVisible),
    [effectiveTinyMarkersVisible, tinyMarkerData],
  );
  const visibleTinyMarkerIds = useMemo(
    () => new Set(visibleTinyMarkerData.map((item) => item.id)),
    [visibleTinyMarkerData],
  );
  const isMultiCountryMap = useMemo(
    () => new Set(features.map((feature) => feature.properties.countryCode)).size > 1,
    [features],
  );
  // Dissolve each country's subdivisions to its outer edge so the world map
  // shows country boundaries, not just a field of equal-weight provinces.
  const countryBorderPaths = useMemo(() => {
    if (!isMultiCountryMap) {
      return [];
    }

    const groups = new Map<string, SubdivisionFeature[]>();
    for (const item of pathData) {
      const code = item.feature.properties.countryCode;
      const list = groups.get(code);
      if (list) {
        list.push(item.feature);
      } else {
        groups.set(code, [item.feature]);
      }
    }

    return [...groups.entries()]
      .map(([code, countryFeatures]) => ({
        code,
        d: countryOutlinePathForFeatures(countryFeatures, path),
      }))
      .filter((item) => item.d);
  }, [isMultiCountryMap, path, pathData]);
  const tinyMarkerToggleLabel = hasOptionalTinyMarkers
    ? forceTinyMarkers
      ? "Small subdivisions use clickable dots in Click mode"
      : tinyMarkersVisible
      ? "Hide tiny places"
      : "Show tiny places"
    : requiredTinyMarkerData.length
      ? "Required tiny-place markers are always shown"
      : "No tiny places in this view";
  const hintBox = useMemo(() => {
    const target = currentTargetId
      ? features.find((feature) => feature.properties.id === currentTargetId)
      : undefined;

    // The first hint names the country; the outline starts on the second.
    const boxLevel = hintLevel >= 2 ? hintLevel - 1 : 0;
    return target ? hintBoxForFeature(target, features, path, boxLevel) : null;
  }, [currentTargetId, features, hintLevel, path]);
  const wrongFlashItem = useMemo(
    () => pathData.find((item) => item.id === wrongFlashId) || null,
    [pathData, wrongFlashId],
  );
  const countryCompletionGlowItems = useMemo(() => {
    if (!completedCountryGlowCodes.length || !completedCountryGlowRun) {
      return [];
    }

    return [...new Set(completedCountryGlowCodes)]
      .map((countryCode) => {
        const countryFeatures = features.filter(
          (feature) => feature.properties.countryCode === countryCode,
        );
        const markers = pathData.filter(
          (item) =>
            item.feature.properties.countryCode === countryCode && item.tinyMarker,
        );

        return {
          code: countryCode,
          d: countryOutlinePathForFeatures(countryFeatures, path),
          markers,
        };
      })
      .filter((item) => item.d || item.markers.length);
  }, [completedCountryGlowCodes, completedCountryGlowRun, features, path, pathData]);
  const shouldShowCountryOutline = revealed && scope.kind !== "world";
  const countryOutlinePath = useMemo(
    () =>
      shouldShowCountryOutline
        ? countryOutlinePathForFeatures(features, path)
        : "",
    [features, path, shouldShowCountryOutline],
  );
  const focusItem = useMemo(
    () => pathData.find((item) => item.id === focusFeatureId) || null,
    [focusFeatureId, pathData],
  );

  const scopeResetKey = `${scope.kind}:${scope.value}:${features.length}:${projectionKind}`;

  useEffect(() => {
    writeStorage(PROJECTION_KEY, projectionKind);
  }, [projectionKind]);

  useEffect(() => {
    writeStorage(TINY_MARKERS_KEY, tinyMarkersVisible ? "1" : "0");
  }, [tinyMarkersVisible]);

  useEffect(() => {
    if (!clickable || !pathData.length) {
      setKeyboardActiveId(null);
      return;
    }

    setKeyboardActiveId((current) =>
      current && pathData.some((item) => item.id === current)
        ? current
        : pathData[0].id,
    );
  }, [clickable, pathData, scopeResetKey]);

  useEffect(() => {
    if (!svgRef.current) {
      return undefined;
    }

    const svgNode = svgRef.current;
    const svg = select(svgRef.current);
    const updateZoomScale = (scale: number) => {
      zoomScaleRef.current = scale;
      if (zoomFrameRef.current !== null) {
        return;
      }

      zoomFrameRef.current = window.requestAnimationFrame(() => {
        zoomFrameRef.current = null;
        setZoomScale(zoomScaleRef.current);
      });
    };
    const mapZoom = zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, MAP_MAX_ZOOM])
      .translateExtent([
        [-WIDTH, -HEIGHT],
        [WIDTH * 2, HEIGHT * 2],
      ])
      .on("zoom", (event) => {
        mapGroupRef.current?.setAttribute("transform", event.transform.toString());
        updateZoomScale(event.transform.k);
      });

    svg.call(mapZoom).on("dblclick.zoom", null);
    svgNode.addEventListener("wheel", preventMapWheelScroll, {
      capture: true,
      passive: false,
    });
    zoomRef.current = mapZoom;

    return () => {
      svgNode.removeEventListener("wheel", preventMapWheelScroll, {
        capture: true,
      });
      svg.on(".zoom", null);
      if (zoomFrameRef.current !== null) {
        window.cancelAnimationFrame(zoomFrameRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    const shell = shellRef.current;
    if (!shell) {
      return undefined;
    }

    // The map is drawn in the container's own pixel space, so it fills a
    // portrait phone as well as a wide desktop instead of letterboxing.
    const measure = () => {
      const next = measureViewport(shell);
      if (next) {
        setSize((current) => (sameViewport(current, next) ? current : next));
      }
    };

    measure();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }

    const observer = new ResizeObserver(measure);
    observer.observe(shell);
    shell
      .closest(".map-stage")
      ?.querySelectorAll(".type-map-hud .quiz-bar, .find-map-hud, .map-session-hud")
      .forEach((element) => observer.observe(element));
    return () => observer.disconnect();
    // Re-subscribe when the quiz mode swaps which HUD panel overlays the map.
  }, [clickable]);

  useEffect(() => {
    zoomRef.current?.translateExtent([
      [-size.width, -size.height],
      [size.width * 2, size.height * 2],
    ]);
  }, [size]);

  useEffect(() => {
    if (!svgRef.current || !zoomRef.current) {
      return;
    }

    zoomScaleRef.current = 1;
    setZoomScale(1);
    select(svgRef.current)
      .transition()
      .duration(260)
      .call(zoomRef.current.transform, zoomIdentity);
  }, [scopeResetKey]);

  useEffect(() => {
    if (
      !focusItem ||
      !focusRequestNonce ||
      focusRequestNonce === handledFocusNonceRef.current ||
      !svgRef.current ||
      !zoomRef.current
    ) {
      return;
    }

    handledFocusNonceRef.current = focusRequestNonce;

    select(svgRef.current)
      .transition()
      .duration(520)
      .call(zoomRef.current.transform, focusTransformForItem(focusItem, size));
  }, [focusItem, focusRequestNonce, size]);

  function zoomBy(factor: number) {
    if (!svgRef.current || !zoomRef.current) {
      return;
    }
    select(svgRef.current)
      .transition()
      .duration(180)
      .call(zoomRef.current.scaleBy, factor);
  }

  function resetZoom() {
    if (!svgRef.current || !zoomRef.current) {
      return;
    }
    select(svgRef.current)
      .transition()
      .duration(220)
      .call(zoomRef.current.transform, zoomIdentity);
  }

  const showTooltip = useCallback(
    (
      event: MouseEvent<SVGPathElement | SVGCircleElement>,
      feature: SubdivisionFeature,
      forceShow = false,
    ) => {
      const isFound = guessed.has(feature.properties.id);
      const canShowName =
        isFound ||
        revealed ||
        revealedIds.has(feature.properties.id) ||
        wrongIds.has(feature.properties.id);
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect) {
        return;
      }

      if (!canShowName && !forceShow) {
        setTooltip(null);
        return;
      }

      const title = feature.properties.name;
      const meta = `${feature.properties.typeEn} in ${feature.properties.country}`;

      setTooltip({
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        title,
        local: feature.properties.localNames.join(" / "),
        native: nativeNameText(feature),
        meta,
      });
    },
    [guessed, revealed, revealedIds, wrongIds],
  );

  const clickFeature = useCallback(
    (
      event: MouseEvent<SVGPathElement | SVGCircleElement>,
      feature: SubdivisionFeature,
    ) => {
      onFeatureClick?.(feature);
      if (clickable) {
        showTooltip(event, feature, true);
      }
    },
    [clickable, onFeatureClick, showTooltip],
  );

  const enterFeature = useCallback(
    (feature: SubdivisionFeature) => {
      onHover(feature.properties.id);
    },
    [onHover],
  );

  const leaveFeature = useCallback(() => {
    setTooltip(null);
    onHover(null);
  }, [onHover]);

  const handleFeatureKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!clickable) {
        return;
      }

      const pressedKey = event.key;
      const featureId =
        event.target instanceof Element
          ? event.target.getAttribute("data-feature-id")
          : null;
      const feature = pathData.find((item) => item.id === featureId)?.feature;
      if (!feature) {
        return;
      }

      if (pressedKey === "Enter" || pressedKey === " ") {
        event.preventDefault();
        onFeatureClick?.(feature);
        return;
      }

      const direction = {
        ArrowDown: [0, 1],
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
      }[pressedKey];
      const currentIndex = pathData.findIndex((item) => item.id === feature.properties.id);
      let nextItem: PathDatum | undefined;

      if (pressedKey === "Home") {
        nextItem = pathData[0];
      } else if (pressedKey === "End") {
        nextItem = pathData[pathData.length - 1];
      } else if (direction && currentIndex >= 0) {
        const current = pathData[currentIndex];
        const currentX = (current.bounds[0][0] + current.bounds[1][0]) / 2;
        const currentY = (current.bounds[0][1] + current.bounds[1][1]) / 2;
        const [directionX, directionY] = direction;

        nextItem = pathData
          .filter((item) => item.id !== current.id)
          .map((item) => {
            const itemX = (item.bounds[0][0] + item.bounds[1][0]) / 2;
            const itemY = (item.bounds[0][1] + item.bounds[1][1]) / 2;
            const deltaX = itemX - currentX;
            const deltaY = itemY - currentY;
            const primary = deltaX * directionX + deltaY * directionY;
            const perpendicular = Math.abs(deltaX * directionY - deltaY * directionX);
            return { item, primary, score: primary + perpendicular * 1.7 };
          })
          .filter((candidate) => candidate.primary > 1)
          .sort((a, b) => a.score - b.score)[0]?.item;
      }

      if (!nextItem) {
        return;
      }

      event.preventDefault();
      setKeyboardActiveId(nextItem.id);
      onHover(nextItem.id);
      window.requestAnimationFrame(() => {
        const focusTarget = [...(svgRef.current?.querySelectorAll<SVGElement>(
          "[data-feature-id]",
        ) || [])].find(
          (element) =>
            element.getAttribute("data-feature-id") === nextItem.id &&
            element.getAttribute("tabindex") === "0",
        );
        focusTarget?.focus();
      });
    },
    [clickable, onFeatureClick, onHover, pathData],
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) {
      return undefined;
    }

    svg.addEventListener("keydown", handleFeatureKeyDown);
    return () => svg.removeEventListener("keydown", handleFeatureKeyDown);
  }, [handleFeatureKeyDown]);

  return (
    <div
      ref={shellRef}
      className={isMultiCountryMap ? "map-shell is-multi-country" : "map-shell"}
    >
      {clickable ? (
        <p className="sr-only" id="map-keyboard-instructions">
          Use the arrow keys to move between subdivisions. Press Enter or Space to select.
        </p>
      ) : null}
      <svg
        ref={svgRef}
        className="quiz-map"
        viewBox={`0 0 ${size.width} ${size.height}`}
        role={clickable ? "group" : "img"}
        aria-label="Interactive subdivision quiz map"
        aria-describedby={clickable ? "map-keyboard-instructions" : undefined}
      >
        <rect className="map-water" width={size.width} height={size.height} />
        <g ref={mapGroupRef}>
          <MapShapes
            activeId={activeId}
            clickable={clickable}
            guessed={guessed}
            keyboardActiveId={keyboardActiveId}
            markerIds={visibleTinyMarkerIds}
            pathData={pathData}
            revealed={revealed}
            revealedIds={revealedIds}
            wrongIds={wrongIds}
            onClick={clickFeature}
            onEnter={enterFeature}
            onLeave={leaveFeature}
            onMove={showTooltip}
          />
          {countryBorderPaths.length ? (
            <g className="country-borders-layer" aria-hidden="true">
              {countryBorderPaths.map((item) => (
                <path key={item.code} className="country-border" d={item.d} />
              ))}
            </g>
          ) : null}
          <CountryCompletionGlowOverlay
            items={countryCompletionGlowItems}
            run={completedCountryGlowRun}
            zoomScale={zoomScale}
          />
          {countryOutlinePath ? (
            <g className="country-outline-layer" aria-hidden="true">
              <path
                data-testid="country-outline-halo"
                className="country-outline-halo"
                d={countryOutlinePath}
              />
              <path
                data-testid="country-outline-line"
                className="country-outline-line"
                d={countryOutlinePath}
              />
            </g>
          ) : null}
          {hintBox ? (
            <rect
              data-testid="map-hint-box"
              className="hint-box"
              x={hintBox.x}
              y={hintBox.y}
              width={hintBox.width}
              height={hintBox.height}
            />
          ) : null}
          {visibleTinyMarkerData.length ? (
            <TinyMarkers
              activeId={activeId}
              clickable={clickable}
              guessed={guessed}
              keyboardActiveId={keyboardActiveId}
              markerData={visibleTinyMarkerData}
              revealed={revealed}
              revealedIds={revealedIds}
              wrongIds={wrongIds}
              zoomScale={zoomScale}
              onClick={clickFeature}
              onEnter={enterFeature}
              onLeave={leaveFeature}
              onMove={showTooltip}
            />
          ) : null}
          <WrongFlashOverlay item={wrongFlashItem} zoomScale={zoomScale} />
        </g>
      </svg>

      <MapControls
        effectiveTinyMarkersVisible={effectiveTinyMarkersVisible}
        forceTinyMarkers={forceTinyMarkers}
        hasOptionalTinyMarkers={hasOptionalTinyMarkers}
        projection={projectionKind}
        setProjection={setProjectionKind}
        resetZoom={resetZoom}
        setTinyMarkersVisible={setTinyMarkersVisible}
        tinyMarkerToggleLabel={tinyMarkerToggleLabel}
        zoomBy={zoomBy}
      />

      <MapTooltip tooltip={tooltip} />
    </div>
  );
}

export default memo(QuizMap);
