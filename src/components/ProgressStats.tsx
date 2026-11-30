import type { ReactNode } from "react";
import { ListChecks } from "lucide-react";
import type { CollectionSummary, CountrySummary, RegionSummary, Scope } from "../domain/types";
import type { FindStats, QuizMode } from "../quiz/quizTypes";
import { formatDuration } from "../quiz/useQuizTimer";

export function ProgressStats({
  collections,
  completedCount,
  countries,
  elapsed,
  findStats,
  label,
  missingCount,
  percent,
  quizMode,
  reviewCount,
  reviewOpen,
  regions,
  scope,
  sessionActions,
  setReviewOpen,
  total,
  onExitPractice,
  practiceActive = false,
}: {
  collections: CollectionSummary[];
  completedCount: number;
  countries: CountrySummary[];
  elapsed: number;
  findStats: FindStats;
  label: string;
  missingCount: number;
  percent: number;
  quizMode: QuizMode;
  reviewCount: number;
  reviewOpen: boolean;
  regions: RegionSummary[];
  scope: Scope;
  sessionActions: ReactNode;
  setReviewOpen: (open: boolean) => void;
  total: number;
  onExitPractice?: () => void;
  practiceActive?: boolean;
}) {
  return (
    <>
      <div className="map-heading">
        <div>
          <h2>{label}</h2>
          <span>
            {total.toLocaleString()} subdivisions
            {scope.kind === "country"
              ? ""
              : ` across ${
                  scope.kind === "region"
                    ? regions.find((region) => region.name === scope.value)?.countries || 0
                    : scope.kind === "collection"
                      ? collections.find((collection) => collection.id === scope.value)?.countries || 0
                      : countries.length
                } countries`}
            {percent > 0 ? ` · ${percent}% complete` : ""}
          </span>
        </div>
        <div className="map-heading-actions">
          {practiceActive ? (
            <button
              type="button"
              className="practice-exit"
              onClick={onExitPractice}
            >
              Exit practice
            </button>
          ) : null}
          {sessionActions}
          <div className={quizMode === "find" ? "metric-row is-find-mode" : "metric-row"}>
            <div>
              <strong>{completedCount.toLocaleString()}</strong>
              <span>{quizMode === "find" ? "done" : "found"}</span>
            </div>
            <div>
              <strong>{missingCount.toLocaleString()}</strong>
              <span>left</span>
            </div>
            {quizMode === "find" ? (
              <>
                <div>
                  <strong>{findStats.wrong.toLocaleString()}</strong>
                  <span>wrong</span>
                </div>
                <div>
                  <strong>{findStats.hints.toLocaleString()}</strong>
                  <span>hints</span>
                </div>
              </>
            ) : null}
            <div>
              <strong>{formatDuration(elapsed)}</strong>
              <span>time</span>
            </div>
          </div>
          <button
            id="review-toggle"
            type="button"
            className="review-toggle"
            aria-expanded={reviewOpen}
            aria-controls="activity-panel"
            onClick={() => setReviewOpen(!reviewOpen)}
          >
            <ListChecks size={17} aria-hidden="true" />
            Review
            <span>{reviewCount.toLocaleString()}</span>
          </button>
        </div>
      </div>

      <div className="progress-track" aria-label={`${percent}% complete`}>
        <div style={{ width: `${percent}%` }} />
      </div>
    </>
  );
}
