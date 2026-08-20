import { memo } from "react";
import type { CSSProperties } from "react";
import {
  tinyMarkerOpacity,
  tinyMarkerRadius,
  tinyScreenSize,
} from "./mapGeometry";
import type { MapFeaturePointerHandler, PathDatum } from "./mapTypes";

type MapShapesProps = {
  activeId: string | null;
  clickable: boolean;
  guessed: Set<string>;
  keyboardActiveId: string | null;
  markerIds: Set<string>;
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
  keyboardActiveId: string | null;
  markerData: PathDatum[];
  revealed: boolean;
  revealedIds: Set<string>;
  wrongIds: Set<string>;
  zoomScale: number;
  onClick?: MapFeaturePointerHandler;
  onEnter: (feature: PathDatum["feature"]) => void;
  onLeave: () => void;
  onMove: MapFeaturePointerHandler;
};

type WrongFlashOverlayProps = {
  item: PathDatum | null;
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
  zoomScale: number;
};

export const MapShapes = memo(function MapShapes({
  activeId,
  clickable,
  guessed,
  keyboardActiveId,
  markerIds,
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
      {pathData.map((item, index) => {
        const isFound = guessed.has(item.id);
        const isWrong = wrongIds.has(item.id);
        const isRevealed = revealedIds.has(item.id);
        const isActive = activeId === item.id;
        const canShowName = isFound || isWrong || isRevealed || revealed;
        const isKeyboardTarget = clickable && !markerIds.has(item.id);
        const className = [
          "subdivision",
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
          <path
            key={item.id}
            data-testid={`map-region-${item.id}`}
            data-feature-id={item.id}
            className={className}
            d={item.d}
            style={item.style}
            role={isKeyboardTarget ? "button" : undefined}
            tabIndex={
              isKeyboardTarget && keyboardActiveId === item.id ? 0 : -1
            }
            aria-label={
              isKeyboardTarget
                ? canShowName
                  ? `${item.feature.properties.name}, ${item.feature.properties.typeEn} in ${item.feature.properties.country}`
                  : `Map area ${index + 1} of ${pathData.length}`
                : undefined
            }
            onMouseEnter={() => onEnter(item.feature)}
            onMouseMove={(event) => onMove(event, item.feature)}
            onMouseLeave={onLeave}
            onClick={(event) => onClick?.(event, item.feature)}
            onFocus={() => onEnter(item.feature)}
            onBlur={onLeave}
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
  keyboardActiveId,
  markerData,
  revealed,
  revealedIds,
  wrongIds,
  zoomScale,
  onClick,
  onEnter,
  onLeave,
  onMove,
}: TinyMarkersProps) {
  return (
    <>
      {markerData.map((item, index) => {
        if (!item.tinyMarker) {
          return null;
        }

        if (
          !item.tinyMarker.alwaysVisible &&
          !tinyScreenSize(item.tinyMarker, zoomScale)
        ) {
          return null;
        }

        const radius = tinyMarkerRadius(item.tinyMarker, zoomScale);
        const markerOpacity = tinyMarkerOpacity(item.tinyMarker, zoomScale);
        const isFound = guessed.has(item.id);
        const isWrong = wrongIds.has(item.id);
        const isRevealed = revealedIds.has(item.id);
        const isActive = activeId === item.id;
        const canShowName = isFound || isWrong || isRevealed || revealed;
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
          <circle
            key={item.id}
            data-testid={`tiny-marker-${item.id}`}
            data-feature-id={item.id}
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
            role={clickable ? "button" : undefined}
            tabIndex={clickable && keyboardActiveId === item.id ? 0 : -1}
            aria-label={
              clickable
                ? canShowName
                  ? `${item.feature.properties.name}, ${item.feature.properties.typeEn} in ${item.feature.properties.country}`
                  : `Small-place marker ${index + 1} of ${markerData.length}`
                : undefined
            }
            onMouseEnter={() => onEnter(item.feature)}
            onMouseMove={(event) => onMove(event, item.feature)}
            onMouseLeave={onLeave}
            onClick={(event) => onClick?.(event, item.feature)}
            onFocus={() => onEnter(item.feature)}
            onBlur={onLeave}
          />
        );
      })}
    </>
  );
});

export const WrongFlashOverlay = memo(function WrongFlashOverlay({
  item,
  zoomScale,
}: WrongFlashOverlayProps) {
  if (!item) {
    return null;
  }

  const radius = item.tinyMarker
    ? Math.max(tinyMarkerRadius(item.tinyMarker, zoomScale), 4 / zoomScale)
    : null;

  return (
    <g
      className="wrong-flash-overlay"
      data-testid="wrong-flash-overlay"
      pointerEvents="none"
    >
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
                  r={Math.max(tinyMarkerRadius(marker.tinyMarker, zoomScale), 5 / zoomScale)}
                />
              ) : null,
            )}
          </g>
        ))}
      </g>
    );
  },
);
