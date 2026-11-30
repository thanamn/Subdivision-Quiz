import { Eye, Lightbulb, SkipForward } from "lucide-react";
import { MAX_FIND_HINTS, type FindStats } from "../quizTypes";
import type { SubdivisionFeature } from "../../domain/types";
import { SessionMenu } from "../../components/SessionMenu";

export function FindActions({
  complete,
  completedCount,
  currentTarget,
  findStats,
  gaveUp,
  giveUpQuiz,
  hintLevel,
  requestHint,
  restartQuiz,
  revealFindTarget,
  skipFindTarget,
}: {
  complete: boolean;
  completedCount: number;
  currentTarget: SubdivisionFeature | undefined;
  findStats: FindStats;
  gaveUp: boolean;
  giveUpQuiz: () => void;
  hintLevel: number;
  requestHint: () => void;
  restartQuiz: () => void;
  revealFindTarget: () => void;
  skipFindTarget: () => void;
}) {
  return (
    <div className="panel-actions find-actions">
      <div className="quiz-action-group">
        <button
          type="button"
          className="hint-action"
          onClick={requestHint}
          disabled={!currentTarget || gaveUp || complete || hintLevel >= MAX_FIND_HINTS}
        >
          <Lightbulb size={17} aria-hidden="true" />
          Hint
          <span className="hint-pips" aria-hidden="true">
            {Array.from({ length: MAX_FIND_HINTS }, (_, index) => (
              <span key={index} className={index < hintLevel ? "is-on" : ""} />
            ))}
          </span>
        </button>
        <button
          type="button"
          className="skip-action"
          onClick={skipFindTarget}
          disabled={!currentTarget || gaveUp || complete}
        >
          <SkipForward size={17} aria-hidden="true" />
          Skip
        </button>
        <button
          type="button"
          className="reveal-action"
          onClick={revealFindTarget}
          disabled={!currentTarget || gaveUp || complete}
        >
          <Eye size={17} aria-hidden="true" />
          Show answer
        </button>
      </div>
      <SessionMenu
        canEnd={!gaveUp && !complete}
        canReset={Boolean(
          gaveUp ||
            completedCount ||
            findStats.wrong ||
            findStats.hints ||
            findStats.reveals ||
            findStats.skips,
        )}
        giveUpQuiz={giveUpQuiz}
        restartQuiz={restartQuiz}
      />
    </div>
  );
}
