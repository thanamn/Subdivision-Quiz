import { Globe2, MapPin, Maximize2, Minus, Plus } from "lucide-react";
import type { MapProjection } from "./mapTypes";

export function MapControls({
  effectiveTinyMarkersVisible,
  forceTinyMarkers,
  hasOptionalTinyMarkers,
  projection,
  resetZoom,
  setProjection,
  setTinyMarkersVisible,
  tinyMarkerToggleLabel,
  zoomBy,
}: {
  effectiveTinyMarkersVisible: boolean;
  forceTinyMarkers: boolean;
  hasOptionalTinyMarkers: boolean;
  projection: MapProjection;
  resetZoom: () => void;
  setProjection: (projection: MapProjection) => void;
  setTinyMarkersVisible: (updater: (current: boolean) => boolean) => void;
  tinyMarkerToggleLabel: string;
  zoomBy: (factor: number) => void;
}) {
  return (
    <div className="zoom-controls" aria-label="Map zoom controls">
      <button
        type="button"
        title="Zoom in"
        aria-label="Zoom in"
        onClick={() => zoomBy(1.65)}
      >
        <Plus size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Zoom out"
        aria-label="Zoom out"
        onClick={() => zoomBy(0.6)}
      >
        <Minus size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        title="Reset map"
        aria-label="Reset map"
        onClick={resetZoom}
      >
        <Maximize2 size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        title={projection === "mercator" ? "Switch to Equal Earth projection" : "Switch to Mercator projection"}
        aria-label={projection === "mercator" ? "Switch to Equal Earth projection" : "Switch to Mercator projection"}
        onClick={() => setProjection(projection === "mercator" ? "equal-earth" : "mercator")}
      >
        <Globe2 size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={
          hasOptionalTinyMarkers && effectiveTinyMarkersVisible
            ? "detail-toggle is-active"
            : "detail-toggle"
        }
        title={tinyMarkerToggleLabel}
        aria-label={tinyMarkerToggleLabel}
        aria-pressed={hasOptionalTinyMarkers && effectiveTinyMarkersVisible}
        disabled={!hasOptionalTinyMarkers || forceTinyMarkers}
        onClick={() => setTinyMarkersVisible((current) => !current)}
      >
        <MapPin size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
