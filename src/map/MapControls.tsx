import { CircleDot, MapPin, Maximize2, Minus, Plus } from "lucide-react";

export function MapControls({
  dotsEnabled,
  dotsForced,
  guidesEnabled,
  hasNavigationGuides,
  hasTinyMarkers,
  resetZoom,
  setDotsVisible,
  setGuidesVisible,
  zoomBy,
}: {
  dotsEnabled: boolean;
  dotsForced: boolean;
  guidesEnabled: boolean;
  hasNavigationGuides: boolean;
  hasTinyMarkers: boolean;
  resetZoom: () => void;
  setDotsVisible: (updater: (current: boolean) => boolean) => void;
  setGuidesVisible: (updater: (current: boolean) => boolean) => void;
  zoomBy: (factor: number) => void;
}) {
  const dotToggleLabel = !hasTinyMarkers
    ? "No optional small-region dots in this view"
    : dotsForced
      ? "Small-region click dots are required"
      : dotsEnabled
        ? "Hide small-region click dots"
        : "Show small-region click dots";
  const guideToggleLabel = !hasNavigationGuides
    ? "No remote-island locators in this view"
    : guidesEnabled
      ? "Hide remote-island locators"
      : "Show remote-island locators";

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
        className={
          hasTinyMarkers && dotsEnabled
            ? "detail-toggle is-active"
            : "detail-toggle"
        }
        title={dotToggleLabel}
        aria-label={dotToggleLabel}
        aria-pressed={hasTinyMarkers && dotsEnabled}
        disabled={!hasTinyMarkers || dotsForced}
        onClick={() => setDotsVisible((current) => !current)}
      >
        <CircleDot size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        className={
          hasNavigationGuides && guidesEnabled
            ? "detail-toggle is-active"
            : "detail-toggle"
        }
        title={guideToggleLabel}
        aria-label={guideToggleLabel}
        aria-pressed={hasNavigationGuides && guidesEnabled}
        disabled={!hasNavigationGuides}
        onClick={() => setGuidesVisible((current) => !current)}
      >
        <MapPin size={17} aria-hidden="true" />
      </button>
    </div>
  );
}
