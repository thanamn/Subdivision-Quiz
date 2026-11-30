import { Info, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { QuizMode } from "../quiz/quizTypes";
import type { SubdivisionFeature, SubdivisionMediaLookup } from "../domain/types";
import { CompletedList } from "./CompletedList";
import { WrongClickList } from "./WrongClickList";

export function SidePanel({
  canPractice,
  complete,
  completedReviewCount,
  completedReviewFeatures,
  gaveUp,
  mediaLookup,
  missingCount,
  missingFeatures,
  onClose,
  onLocate,
  onPractice,
  open,
  quizMode,
  revealedIds,
  setActiveId,
  total,
  wrongClickFeatures,
}: {
  canPractice: boolean;
  complete: boolean;
  completedReviewCount: number;
  completedReviewFeatures: SubdivisionFeature[];
  gaveUp: boolean;
  mediaLookup: SubdivisionMediaLookup;
  missingCount: number;
  missingFeatures: SubdivisionFeature[];
  onClose: () => void;
  onLocate: (id: string) => void;
  onPractice: () => void;
  open: boolean;
  quizMode: QuizMode;
  revealedIds: Set<string>;
  setActiveId: (id: string | null) => void;
  total: number;
  wrongClickFeatures: SubdivisionFeature[];
}) {
  const panelRef = useRef<HTMLElement | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();
    function closeAndRestoreFocus() {
      onClose();
      window.requestAnimationFrame(() =>
        document.querySelector<HTMLButtonElement>("#review-toggle")?.focus(),
      );
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeAndRestoreFocus();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        "button:not(:disabled), [href], input, [tabindex]:not([tabindex='-1'])",
      );
      const first = focusable?.[0];
      const last = focusable?.[focusable.length - 1];
      if (!first || !last) {
        return;
      }

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, open]);

  if (!open) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        className="drawer-scrim is-open"
        aria-label="Close review"
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        id="activity-panel"
        className="side-panel is-open"
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-title"
      >
        <header className="drawer-heading">
          <div>
            <h2 id="review-title">Review</h2>
            <p>
              {completedReviewCount.toLocaleString()} of {total.toLocaleString()} completed
            </p>
            {canPractice ? (
              <button type="button" className="practice-start" onClick={onPractice}>
                Practice {missingCount.toLocaleString()} missed
              </button>
            ) : null}
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="drawer-close"
            aria-label="Close review"
            onClick={onClose}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className="drawer-content">
          {quizMode === "find" && wrongClickFeatures.length ? (
            <section className="answer-section">
              <WrongClickList
                setActiveId={setActiveId}
                wrongClickFeatures={wrongClickFeatures}
              />
            </section>
          ) : null}

          <CompletedList
            complete={complete}
            completedReviewCount={completedReviewCount}
            completedReviewFeatures={completedReviewFeatures}
            gaveUp={gaveUp}
            mediaLookup={mediaLookup}
            missingCount={missingCount}
            missingFeatures={missingFeatures}
            onLocate={onLocate}
            quizMode={quizMode}
            revealedIds={revealedIds}
            setActiveId={setActiveId}
          />
        </div>

        <div className="data-credit">
          <Info size={15} aria-hidden="true" />
          <span>
            Map data: {" "}
            <a
              href="https://docs.overturemaps.org/attribution/"
              target="_blank"
              rel="noreferrer"
            >
              Overture
            </a>
            {", "}
            <a
              href="https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/"
              target="_blank"
              rel="noreferrer"
            >
              Natural Earth ADM1
            </a>
            {", "}
            <a
              href="https://www.wikidata.org/wiki/Wikidata:Licensing"
              target="_blank"
              rel="noreferrer"
            >
              Wikidata
            </a>
            {", "}
            <a
              href="https://github.com/mledoze/countries"
              target="_blank"
              rel="noreferrer"
            >
              countries
            </a>
            {" · "}
            <a
              href={`${import.meta.env.BASE_URL}data/data-attribution.json`}
              target="_blank"
              rel="noreferrer"
            >
              Attribution &amp; ODbL 1.0
            </a>
          </span>
        </div>
      </aside>
    </>
  );
}
