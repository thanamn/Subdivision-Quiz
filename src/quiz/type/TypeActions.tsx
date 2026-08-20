import type { MatchMode } from "../quizTypes";
import { SessionMenu } from "../../components/SessionMenu";

export function TypeMatchModeSwitch({
  matchMode,
  setMatchMode,
}: {
  matchMode: MatchMode;
  setMatchMode: (matchMode: MatchMode) => void;
}) {
  return (
    <div className="mode-row" role="group" aria-label="Duplicate answer mode">
      <button
        type="button"
        className={matchMode === "single" ? "is-active" : ""}
        onClick={() => setMatchMode("single")}
      >
        One
      </button>
      <button
        type="button"
        className={matchMode === "all" ? "is-active" : ""}
        onClick={() => setMatchMode("all")}
      >
        All matches
      </button>
    </div>
  );
}

export function TypeActions({
  complete,
  gaveUp,
  giveUpQuiz,
  guessedCount,
  restartQuiz,
}: {
  complete: boolean;
  gaveUp: boolean;
  giveUpQuiz: () => void;
  guessedCount: number;
  restartQuiz: () => void;
}) {
  return (
    <div className="panel-actions type-actions">
      <SessionMenu
        canEnd={!gaveUp && !complete}
        canReset={Boolean(guessedCount || gaveUp)}
        giveUpQuiz={giveUpQuiz}
        restartQuiz={restartQuiz}
      />
    </div>
  );
}
