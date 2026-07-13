import { memo } from "react";
import type { CSSProperties } from "react";
import {
  tinyMarkerOpacity,
  tinyMarkerHitRadius,
  tinyMarkerRadius,
  tinyScreenSize,
} from "./mapGeometry";
import type {
  MapFeaturePointerHandler,
  PathDatum,
  TinyNavigationGuide,
} from "./mapTypes";

type MapShapesProps = {
  clickable: boolean;
  guessed: Set<string>;
  pathData: PathDatum[];
  revealed: boolean;
  revealedIds: Set<string>;
  wrongIds: Set<string>;
  onClick?: MapFeaturePointerHandler;
  onEnter: (feature: PathDatum["feature"]) => void;
  onLeave: () => void;
  onMove: MapFeaturePointerHandler;
};

type TinyMarkersProps = {
  activeId: string | null;
  clickable: boolean;
  guessed: Set<string>;
  markerData: PathDatum[];
  revealed: boolean;
  revealedIds: Set<string>;
  screenScale: number;
  wrongIds: Set<string>;
  zoomScale: number;
  onClick?: MapFeaturePointerHandler;
  onEnter: (feature: PathDatum["feature"]) => void;
  onLeave: () => void;
  onMove: MapFeaturePointerHandler;
};

type TinyMarkerHitTargetsProps = {
  markerData: PathDatum[];
  screenScale: number;
  zoomScale: number;
  onClick?: MapFeaturePointerHandler;
  onEnter: (feature: PathDatum["feature"]) => void;
  onLeave: () => void;
  onMove: MapFeaturePointerHandler;
};

type WrongFlashOverlayProps = {
  item: PathDatum | null;
  screenScale: number;
  showMarker: boolean;
  zoomScale: number;
};

type ActiveFeatureOverlayProps = {
  guessed: Set<string>;
  item: PathDatum | null;
  revealed: boolean;
  revealedIds: Set<string>;
  wrongIds: Set<string>;
};

type TinyNavigationGuidesProps = {
  guides: TinyNavigationGuide[];
  onActivate: (guide: TinyNavigationGuide) => void;
  screenScale: number;
  zoomScale: number;
};

type CountryGlowItem = {
  code: string;
  d: string;
  markers: PathDatum[];
};

type CountryCompletionGlowOverlayProps = {
  items: CountryGlowItem[];
  run: number;
  screenScale: number;
  zoomScale: number;
};

export const MapShapes = memo(function MapShapes({
  clickable,
  guessed,
  pathData,
  revealed,
  revealedIds,
  wrongIds,
  onClick,
  onEnter,
  onLeave,
  onMove,
}: MapShapesProps) {
  return (
    <>
      {pathData.map((item) => {
        const className = subdivisionClassName(
          item,
          clickable,
          guessed,
          revealed,
          revealedIds,
          wrongIds,
        );

        return (
          <path
            key={item.id}
            data-testid={`map-region-${item.id}`}
            className={className}
            d={item.d}
            style={item.style}
            onMouseEnter={() => onEnter(item.feature)}
            onMouseMove={(event) => onMove(event, item.feature)}
            onMouseLeave={onLeave}
            onClick={(event) => onClick?.(event, item.feature)}
          />
        );
      })}
    </>
  );
});

export const TinyMarkers = memo(function TinyMarkers({
  activeId,
  clickable,
  guessed,
  markerData,
  revealed,
  revealedIds,
  screenScale,
  wrongIds,
  zoomScale,
  onClick,
  onEnter,
  onLeave,
  onMove,
}: TinyMarkersProps) {
  return (
    <>
      {markerData.map((item) => {
        if (!item.tinyMarker) {
          return null;
        }

        if (
          !item.tinyMarker.alwaysVisible &&
          !tinyScreenSize(item.tinyMarker, zoomScale, screenScale)
        ) {
          return null;
        }

        const radius = tinyMarkerRadius(item.tinyMarker, zoomScale, screenScale);
        const markerOpacity = tinyMarkerOpacity(
          item.tinyMarker,
          zoomScale,
          screenScale,
        );
        const isFound = guessed.has(item.id);
        const isWrong = wrongIds.has(item.id);
        const isRevealed = revealedIds.has(item.id);
        const isActive = activeId === item.id;
        const className = [
          "tiny-marker",
          clickable ? "is-clickable" : "",
          isFound
            ? "is-found"
            : isWrong
              ? "is-wrong"
              : revealed || isRevealed
                ? "is-missed"
                : "is-pending",
          isActive ? "is-active" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <g
            key={item.id}
            className="tiny-marker-target"
            onMouseEnter={() => onEnter(item.feature)}
            onMouseMove={(event) => onMove(event, item.feature)}
            onMouseLeave={onLeave}
            onClick={(event) => onClick?.(event, item.feature)}
          >
            <circle
              data-testid={`tiny-marker-${item.id}`}
              className={className}
              cx={item.tinyMarker.x}
              cy={item.tinyMarker.y}
              r={radius}
              style={
                {
                  ...item.style,
                  "--marker-opacity": markerOpacity,
                } as CSSProperties
              }
            />
          </g>
        );
      })}
    </>
  );
});

export const TinyNavigationGuides = memo(function TinyNavigationGuides({
  guides,
  onActivate,
  screenScale,
  zoomScale,
}: TinyNavigationGuidesProps) {
  return (
    <g className="tiny-navigation-guides">
      {guides.map((guide) => (
        <circle
          key={guide.id}
          data-testid={`tiny-guide-${guide.id}`}
          className="tiny-navigation-guide"
          cx={guide.x}
          cy={guide.y}
          r={7 / (zoomScale * screenScale)}
          role="button"
          tabIndex={0}
          aria-label={guide.label}
          onClick={(event) => {
            event.stopPropagation();
            onActivate(guide);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onActivate(guide);
            }
          }}
        />
      ))}
    </g>
  );
});

export const TinyMarkerHitTargets = memo(function TinyMarkerHitTargets({
  markerData,
  screenScale,
  zoomScale,
  onClick,
  onEnter,
  onLeave,
  onMove,
}: TinyMarkerHitTargetsProps) {
  return (
    <g className="tiny-marker-hit-targets">
      {markerData.map((item) => {
        if (!item.tinyMarker) {
          return null;
        }

        const radius = tinyMarkerRadius(item.tinyMarker, zoomScale, screenScale);

        return (
          <circle
            key={item.id}
            data-testid={`tiny-marker-hit-${item.id}`}
            className="tiny-marker-hit-target"
            cx={item.tinyMarker.x}
            cy={item.tinyMarker.y}
            r={Math.max(
              radius,
              tinyMarkerHitRadius(zoomScale, screenScale),
            )}
            onMouseEnter={() => onEnter(item.feature)}
            onMouseMove={(event) => onMove(event, item.feature)}
            onMouseLeave={onLeave}
            onClick={(event) => onClick?.(event, item.feature)}
          />
        );
      })}
    </g>
  );
});

export const ActiveFeatureOverlay = memo(function ActiveFeatureOverlay({
  guessed,
  item,
  revealed,
  revealedIds,
  wrongIds,
}: ActiveFeatureOverlayProps) {
  if (!item) {
    return null;
  }

  return (
    <path
      data-testid="active-feature-overlay"
      className={`${subdivisionClassName(
        item,
        false,
        guessed,
        revealed,
        revealedIds,
        wrongIds,
      )} is-active active-feature-overlay`}
      d={item.d}
      style={item.style}
      pointerEvents="none"
    />
  );
});

function subdivisionClassName(
  item: PathDatum,
  clickable: boolean,
  guessed: Set<string>,
  revealed: boolean,
  revealedIds: Set<string>,
  wrongIds: Set<string>,
) {
  const isFound = guessed.has(item.id);
  const isWrong = wrongIds.has(item.id);
  const isRevealed = revealedIds.has(item.id);

  return [
    "subdivision",
    clickable ? "is-clickable" : "",
    isFound
      ? "is-found"
      : isWrong
        ? "is-wrong"
        : revealed || isRevealed
          ? "is-missed"
          : "is-pending",
  ]
    .filter(Boolean)
    .join(" ");
}

export const WrongFlashOverlay = memo(function WrongFlashOverlay({
  item,
  screenScale,
  showMarker,
  zoomScale,
}: WrongFlashOverlayProps) {
  if (!item) {
    return null;
  }

  const radius = item.tinyMarker && showMarker
    ? Math.max(
        tinyMarkerRadius(item.tinyMarker, zoomScale, screenScale),
        4 / (zoomScale * screenScale),
      )
    : null;

  return (
    <g className="wrong-flash-overlay" pointerEvents="none">
      <path className="wrong-flash-shape" d={item.d} />
      {item.tinyMarker && radius ? (
        <circle
          className="wrong-flash-marker"
          cx={item.tinyMarker.x}
          cy={item.tinyMarker.y}
          r={radius}
        />
      ) : null}
    </g>
  );
});

export const CountryCompletionGlowOverlay = memo(
  function CountryCompletionGlowOverlay({
    items,
    run,
    screenScale,
    zoomScale,
  }: CountryCompletionGlowOverlayProps) {
    if (!items.length || !run) {
      return null;
    }

    return (
      <g
        key={run}
        className="country-completion-glow-overlay"
        data-testid="country-completion-glow-overlay"
        pointerEvents="none"
      >
        {items.map((item) => (
          <g
            key={item.code}
            className="country-completion-glow-item"
            data-testid={`country-completion-glow-${item.code}`}
          >
            {item.d ? (
              <>
                <path className="country-completion-glow-halo" d={item.d} />
                <path className="country-completion-glow-line" d={item.d} />
              </>
            ) : null}
            {item.markers.map((marker) =>
              marker.tinyMarker ? (
                <circle
                  key={marker.id}
                  className="country-completion-glow-marker"
                  cx={marker.tinyMarker.x}
                  cy={marker.tinyMarker.y}
                  r={Math.max(
                    tinyMarkerRadius(marker.tinyMarker, zoomScale, screenScale),
                    5 / (zoomScale * screenScale),
                  )}
                />
              ) : null,
            )}
          </g>
        ))}
      </g>
    );
  },
);
