import type { FormEvent, RefObject } from "react";
import { Check, Search } from "lucide-react";
import type { GuessFeedback } from "./useTypeQuiz";

export function TypeGuessForm({
  feedback,
  handleQueryChange,
  inputRef,
  query,
  submitGuess,
}: {
  feedback: GuessFeedback;
  handleQueryChange: (value: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
  query: string;
  submitGuess: (event: FormEvent) => void;
}) {
  return (
    <form
      className={feedback ? `guess-form is-${feedback.kind}` : "guess-form"}
      onSubmit={submitGuess}
    >
      <Search size={18} aria-hidden="true" />
      <input
        ref={inputRef}
        aria-label="Subdivision answer"
        value={query}
        onChange={(event) => handleQueryChange(event.target.value)}
        placeholder="Type a subdivision"
        autoComplete="off"
      />
      <button type="submit">
        <Check size={17} aria-hidden="true" />
        Enter
      </button>
      {feedback ? (
        <div className="guess-feedback" role="status">
          <strong>{feedback.title}</strong>
          {feedback.detail ? <span>{feedback.detail}</span> : null}
        </div>
      ) : null}
    </form>
  );
}
