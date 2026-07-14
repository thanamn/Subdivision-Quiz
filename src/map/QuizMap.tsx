import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import {
  geoAzimuthalEqualArea,
  geoEqualEarth,
  geoMercator,
  geoPath,
} from "d3-geo";
import { select } from "d3-selection";
import "d3-transition";
import { zoom, zoomIdentity, type ZoomBehavior } from "d3-zoom";
import type { Scope, SubdivisionFeature } from "../domain/types";
import { MapControls } from "./MapControls";
import {
  ActiveFeatureOverlay,
  CountryCompletionGlowOverlay,
  MapShapes,
  TinyMarkerHitTargets,
  TinyNavigationGuides,
  TinyMarkers,
  WrongFlashOverlay,
} from "./MapShapes";
import { MapTooltip } from "./MapTooltip";
import {
  HEIGHT,
  MAP_COLORS,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  REGION_TINY_MARKER_MIN_ZOOM,
  TINY_DOTS_KEY,
  TINY_MARKERS_KEY,
  VIEWPORT_TINY_MARKER_LIMIT,
  WIDTH,
  WORLD_TINY_MARKER_MIN_ZOOM,
} from "./mapConstants";
import {
  countryOutlinePathForFeatures,
  featureCollection,
  focusTransformForBounds,
  focusTransformForItem,
  hintBoxForFeature,
  nativeNameText,
  tinyMarkerForFeature,
  viewportBoundsForTransform,
  visibleTinyMarkerItems,
} from "./mapGeometry";
import { tinyMarkerNavigationGuides } from "./tinyMarkerOverviewPolicy";
import type {
  PathDatum,
  QuizMapProps,
  TinyNavigationGuide,
  TooltipState,
} from "./mapTypes";

export { visibleTinyMarkerItems } from "./mapGeometry";

export function minimumZoomForScope(scope: Scope) {
  return scope.kind === "world" ? 1 : MAP_MIN_ZOOM;
}

export function tinyMarkerRevealZoomForScope(scope: Scope) {
  if (scope.kind === "country") {
    return 1;
  }

  return scope.kind === "region"
    ? REGION_TINY_MARKER_MIN_ZOOM
    : WORLD_TINY_MARKER_MIN_ZOOM;
}

export function projectionForScope(scope: Scope) {
  if (scope.kind === "world") {
    return geoEqualEarth();
  }

  if (
    (scope.kind === "region" && scope.value === "Antarctic") ||
    (scope.kind === "country" && scope.value === "ATA")
  ) {
    return geoAzimuthalEqualArea().rotate([0, 90]);
  }

  return geoMercator();
}

function initialStoredPreference(key: string, defaultValue: boolean) {
  if (typeof window === "undefined") {
    return defaultValue;
  }

  const storedValue = window.localStorage.getItem(key);
  return storedValue === null ? defaultValue : storedValue === "1";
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
  const svgRef = useRef<SVGSVGElement | null>(null);
  const mapGroupRef = useRef<SVGGElement | null>(null);
  const zoomRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const zoomScaleRef = useRef(1);
  const zoomTransformRef = useRef(zoomIdentity);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [mapScreenScale, setMapScreenScale] = useState(1);
  const [zoomScale, setZoomScale] = useState(1);
  const [zoomTransform, setZoomTransform] = useState(zoomIdentity);
  const [tinyDotsVisible, setTinyDotsVisible] = useState(() =>
    initialStoredPreference(TINY_DOTS_KEY, true),
  );
  const [islandGuidesVisible, setIslandGuidesVisible] = useState(() =>
    initialStoredPreference(TINY_MARKERS_KEY, false),
  );
  const minimumZoom = minimumZoomForScope(scope);
  const tinyMarkerRevealZoom = tinyMarkerRevealZoomForScope(scope);

  const path = useMemo(() => {
    const projection = projectionForScope(scope);

    projection.fitExtent(
      [
        [18, 18],
        [WIDTH - 18, HEIGHT - 18],
      ],
      featureCollection(features),
    );

    return geoPath(projection);
  }, [features, scope.kind]);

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
            tinyMarker: tinyMarkerForFeature(feature, path, scope, bounds),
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
  const pathDataById = useMemo(
    () => new Map(pathData.map((item) => [item.id, item])),
    [pathData],
  );
  const navigationGuideData = useMemo(
    () =>
      scope.kind === "country" ? [] : tinyMarkerNavigationGuides(pathData),
    [pathData, scope.kind],
  );
  const optionalTinyMarkerData = useMemo(
    () => tinyMarkerData.filter((item) => !item.tinyMarker?.alwaysVisible),
    [tinyMarkerData],
  );
  const requiredTinyMarkerData = useMemo(
    () => tinyMarkerData.filter((item) => item.tinyMarker?.alwaysVisible),
    [tinyMarkerData],
  );
  const hasContextualTinyMarkers = optionalTinyMarkerData.length > 0;
  const dotsEnabled = tinyDotsVisible || forceTinyMarkers;
  const viewportTinyMarkerOptions = useMemo(
    () =>
      scope.kind === "country"
        ? undefined
        : {
            maxVisible: VIEWPORT_TINY_MARKER_LIMIT,
            minZoom: forceTinyMarkers ? 1 : tinyMarkerRevealZoom,
            screenScale: mapScreenScale,
            viewportBounds: viewportBoundsForTransform(zoomTransform),
            zoomScale,
          },
    [
      forceTinyMarkers,
      mapScreenScale,
      scope.kind,
      tinyMarkerRevealZoom,
      zoomScale,
      zoomTransform,
    ],
  );
  const contextualMarkersVisible =
    hasContextualTinyMarkers &&
    dotsEnabled &&
    (scope.kind === "country" ||
      forceTinyMarkers ||
      zoomScale >= tinyMarkerRevealZoom);
  const visibleTinyMarkerData = useMemo(
    () =>
      visibleTinyMarkerItems(
        tinyMarkerData,
        contextualMarkersVisible,
        viewportTinyMarkerOptions,
      ),
    [contextualMarkersVisible, tinyMarkerData, viewportTinyMarkerOptions],
  );
  const visibleTinyMarkerIds = useMemo(
    () => new Set(visibleTinyMarkerData.map((item) => item.id)),
    [visibleTinyMarkerData],
  );
  const visibleNavigationGuides =
    islandGuidesVisible && zoomScale < tinyMarkerRevealZoom
      ? navigationGuideData
      : [];
  const isMultiCountryMap = useMemo(
    () => new Set(features.map((feature) => feature.properties.countryCode)).size > 1,
    [features],
  );
  const hintBox = useMemo(() => {
    const target = currentTargetId
      ? features.find((feature) => feature.properties.id === currentTargetId)
      : undefined;

    return target ? hintBoxForFeature(target, features, path, hintLevel) : null;
  }, [currentTargetId, features, hintLevel, path]);
  const wrongFlashItem = useMemo(
    () => (wrongFlashId ? pathDataById.get(wrongFlashId) || null : null),
    [pathDataById, wrongFlashId],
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
    () => (focusFeatureId ? pathDataById.get(focusFeatureId) || null : null),
    [focusFeatureId, pathDataById],
  );

  const scopeResetKey = `${scope.kind}:${scope.value}:${features.length}`;

  useEffect(() => {
    window.localStorage.setItem(
      TINY_DOTS_KEY,
      tinyDotsVisible ? "1" : "0",
    );
  }, [tinyDotsVisible]);

  useEffect(() => {
    window.localStorage.setItem(
      TINY_MARKERS_KEY,
      islandGuidesVisible ? "1" : "0",
    );
  }, [islandGuidesVisible]);

  useEffect(() => {
    if (!svgRef.current) {
      return undefined;
    }

    const svgNode = svgRef.current;
    const updateMapScreenScale = () => {
      const rect = svgNode.getBoundingClientRect();
      const nextScale = Math.min(rect.width / WIDTH, rect.height / HEIGHT);
      if (Number.isFinite(nextScale) && nextScale > 0) {
        setMapScreenScale((current) =>
          Math.abs(current - nextScale) < 0.005 ? current : nextScale,
        );
      }
    };

    updateMapScreenScale();
    const resizeObserver =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(updateMapScreenScale);
    if (resizeObserver) {
      resizeObserver.observe(svgNode);
    } else {
      window.addEventListener("resize", updateMapScreenScale);
    }

    return () => {
      resizeObserver?.disconnect();
      if (!resizeObserver) {
        window.removeEventListener("resize", updateMapScreenScale);
      }
    };
  }, []);

  useEffect(() => {
    if (!svgRef.current) {
      return undefined;
    }

    const svgNode = svgRef.current;
    const svg = select(svgRef.current);
    const commitZoomTransform = (transform: typeof zoomIdentity) => {
      zoomScaleRef.current = transform.k;
      zoomTransformRef.current = transform;
      setZoomScale(transform.k);
      setZoomTransform(transform);
    };
    const mapZoom = zoom<SVGSVGElement, unknown>()
      .scaleExtent([minimumZoom, MAP_MAX_ZOOM])
      .translateExtent([
        [-WIDTH, -HEIGHT],
        [WIDTH * 2, HEIGHT * 2],
      ])
      .on("zoom", (event) => {
        zoomScaleRef.current = event.transform.k;
        zoomTransformRef.current = event.transform;
        mapGroupRef.current?.setAttribute("transform", event.transform.toString());
      })
      .on("end", (event) => {
        commitZoomTransform(event.transform);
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
    };
  }, [minimumZoom]);

  useEffect(() => {
    if (!svgRef.current || !zoomRef.current) {
      return;
    }

    zoomScaleRef.current = 1;
    zoomTransformRef.current = zoomIdentity;
    setZoomScale(1);
    setZoomTransform(zoomIdentity);
    select(svgRef.current)
      .transition()
      .duration(260)
      .call(zoomRef.current.transform, zoomIdentity);
  }, [scopeResetKey]);

  useEffect(() => {
    if (!focusItem || !focusRequestNonce || !svgRef.current || !zoomRef.current) {
      return;
    }

    select(svgRef.current)
      .transition()
      .duration(520)
      .call(zoomRef.current.transform, focusTransformForItem(focusItem));
  }, [focusItem, focusRequestNonce]);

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

  const activateNavigationGuide = useCallback(
    (guide: TinyNavigationGuide) => {
      if (!svgRef.current || !zoomRef.current) {
        return;
      }

      select(svgRef.current)
        .transition()
        .duration(360)
        .call(
          zoomRef.current.transform,
          focusTransformForBounds(guide.bounds, tinyMarkerRevealZoom),
        );
    },
    [tinyMarkerRevealZoom],
  );
  const activePathItem = useMemo(
    () => (activeId ? pathDataById.get(activeId) || null : null),
    [activeId, pathDataById],
  );

  const showTooltip = useCallback(
    (
      event: MouseEvent<SVGElement>,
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
      event: MouseEvent<SVGElement>,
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

  return (
    <div className={isMultiCountryMap ? "map-shell is-multi-country" : "map-shell"}>
      <svg
        ref={svgRef}
        className="quiz-map"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Interactive subdivision quiz map"
      >
        <rect className="map-water" width={WIDTH} height={HEIGHT} />
        <g ref={mapGroupRef}>
          {visibleTinyMarkerData.length ? (
            <TinyMarkerHitTargets
              markerData={visibleTinyMarkerData}
              screenScale={mapScreenScale}
              zoomScale={zoomScale}
              onClick={clickFeature}
              onEnter={enterFeature}
              onLeave={leaveFeature}
              onMove={showTooltip}
            />
          ) : null}
          <MapShapes
            clickable={clickable}
            guessed={guessed}
            pathData={pathData}
            revealed={revealed}
            revealedIds={revealedIds}
            wrongIds={wrongIds}
            onClick={clickFeature}
            onEnter={enterFeature}
            onLeave={leaveFeature}
            onMove={showTooltip}
          />
          <ActiveFeatureOverlay
            guessed={guessed}
            item={activePathItem}
            revealed={revealed}
            revealedIds={revealedIds}
            wrongIds={wrongIds}
          />
          <CountryCompletionGlowOverlay
            items={countryCompletionGlowItems}
            run={completedCountryGlowRun}
            screenScale={mapScreenScale}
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
          {visibleNavigationGuides.length ? (
            <TinyNavigationGuides
              guides={visibleNavigationGuides}
              screenScale={mapScreenScale}
              zoomScale={zoomScale}
              onActivate={activateNavigationGuide}
            />
          ) : null}
          {visibleTinyMarkerData.length ? (
            <TinyMarkers
              activeId={activeId}
              clickable={clickable}
              guessed={guessed}
              markerData={visibleTinyMarkerData}
              revealed={revealed}
              revealedIds={revealedIds}
              screenScale={mapScreenScale}
              wrongIds={wrongIds}
              zoomScale={zoomScale}
              onClick={clickFeature}
              onEnter={enterFeature}
              onLeave={leaveFeature}
              onMove={showTooltip}
            />
          ) : null}
          <WrongFlashOverlay
            item={wrongFlashItem}
            screenScale={mapScreenScale}
            showMarker={Boolean(
              wrongFlashItem && visibleTinyMarkerIds.has(wrongFlashItem.id),
            )}
            zoomScale={zoomScale}
          />
        </g>
      </svg>

      <MapControls
        dotsEnabled={dotsEnabled}
        dotsForced={forceTinyMarkers}
        guidesEnabled={islandGuidesVisible}
        hasNavigationGuides={navigationGuideData.length > 0}
        hasTinyMarkers={optionalTinyMarkerData.length > 0}
        resetZoom={resetZoom}
        setDotsVisible={setTinyDotsVisible}
        setGuidesVisible={setIslandGuidesVisible}
        zoomBy={zoomBy}
      />

      <MapTooltip tooltip={tooltip} />
    </div>
  );
}

export default memo(QuizMap);
