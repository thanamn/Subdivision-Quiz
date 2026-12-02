import { useEffect, useRef } from "react";
import type { FindStats, QuizMode } from "../quiz/quizTypes";
import { formatDuration } from "../quiz/useQuizTimer";

export function CompletionCard({
  completed,
  elapsed,
  findStats,
  gaveUp = false,
  label,
  onClose,
  onExitPractice,
  onRestart,
  onReview,
  onShare,
  percent,
  practiceActive = false,
  quizMode,
  total,
}: {
  completed: number;
  elapsed: number;
  findStats: FindStats;
  gaveUp?: boolean;
  label: string;
  onClose: () => void;
  onExitPractice?: () => void;
  onRestart: () => void;
  onReview: () => void;
  onShare: () => void;
  percent: number;
  practiceActive?: boolean;
  quizMode: QuizMode;
  total: number;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      if (event.key !== "Tab") {
        return;
      }

      const focusable = cardRef.current?.querySelectorAll<HTMLElement>("button");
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

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      if (previousFocus?.isConnected) {
        previousFocus.focus();
      }
    };
  }, [onClose]);

  return (
    <div
      className="completion-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="completion-title"
      aria-describedby="completion-lede"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section className="completion-card" ref={cardRef}>
        <span className="completion-eyebrow">
          {gaveUp ? "Ended" : "Complete"}
        </span>
        <h2 id="completion-title">{label}</h2>
        <p className="completion-lede" id="completion-lede">
          {gaveUp
            ? "The remaining subdivisions are revealed."
            : "Every subdivision accounted for."}
        </p>

        <div className="completion-stats">
          <div>
            <strong>{percent}%</strong>
            <span>{gaveUp ? "found" : "complete"}</span>
          </div>
          <div>
            <strong>{formatDuration(elapsed)}</strong>
            <span>time</span>
          </div>
          <div>
            <strong>
              {completed.toLocaleString()}/{total.toLocaleString()}
            </strong>
            <span>found</span>
          </div>
          {quizMode === "find" ? (
            <div>
              <strong>{findStats.hints.toLocaleString()}</strong>
              <span>hints used</span>
            </div>
          ) : null}
        </div>

        <div className="completion-actions">
          <button type="button" className="is-primary" onClick={onShare}>
            Share result
          </button>
          <button type="button" onClick={onReview}>
            Review answers
          </button>
          {practiceActive ? (
            <button type="button" onClick={onExitPractice}>
              Exit practice
            </button>
          ) : (
            <button type="button" onClick={onRestart}>
              Play again
            </button>
          )}
          <button type="button" ref={closeRef} onClick={onClose}>
            Close
          </button>
        </div>
      </section>
    </div>
  );
}
