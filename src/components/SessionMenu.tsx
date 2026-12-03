import { Flag, MoreHorizontal, RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

export function SessionMenu({
  canEnd,
  canReset,
  giveUpQuiz,
  onToggleSpellingHelp,
  restartQuiz,
  spellingHelp,
}: {
  canEnd: boolean;
  canReset: boolean;
  giveUpQuiz: () => void;
  onToggleSpellingHelp?: () => void;
  restartQuiz: () => void;
  spellingHelp?: boolean;
}) {
  const detailsRef = useRef<HTMLDetailsElement | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return undefined;
    }

    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !detailsRef.current?.contains(event.target)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        detailsRef.current?.querySelector("summary")?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function runAction(action: () => void) {
    setOpen(false);
    action();
  }

  return (
    <details
      className="session-menu"
      ref={detailsRef}
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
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
        {spellingHelp !== undefined && onToggleSpellingHelp ? (
          <label className="session-toggle">
            <input
              type="checkbox"
              checked={spellingHelp}
              onChange={onToggleSpellingHelp}
            />
            <span>
              Spelling help
              <small>Suggest close names after a miss</small>
            </span>
          </label>
        ) : null}
      </div>
    </details>
  );
}
