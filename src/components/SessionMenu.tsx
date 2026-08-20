import { Flag, MoreHorizontal, RotateCcw } from "lucide-react";
import { useRef } from "react";

export function SessionMenu({
  canEnd,
  canReset,
  giveUpQuiz,
  restartQuiz,
}: {
  canEnd: boolean;
  canReset: boolean;
  giveUpQuiz: () => void;
  restartQuiz: () => void;
}) {
  const detailsRef = useRef<HTMLDetailsElement | null>(null);

  function runAction(action: () => void) {
    detailsRef.current?.removeAttribute("open");
    action();
  }

  return (
    <details className="session-menu" ref={detailsRef}>
      <summary aria-label="Quiz options" title="Quiz options">
        <MoreHorizontal size={18} aria-hidden="true" />
        <span>Options</span>
      </summary>
      <div className="session-menu-popover">
        <button type="button" disabled={!canReset} onClick={() => runAction(restartQuiz)}>
          <RotateCcw size={16} aria-hidden="true" />
          Reset progress
        </button>
        <button
          type="button"
          className="danger-menu-item"
          disabled={!canEnd}
          onClick={() => runAction(giveUpQuiz)}
        >
          <Flag size={16} aria-hidden="true" />
          End and reveal
        </button>
      </div>
    </details>
  );
}
