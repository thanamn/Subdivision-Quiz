import { useEffect } from "react";
import type { Scope } from "../domain/types";
import type { MatchMode, QuizMode } from "../quiz/quizTypes";
import { writeStorage } from "./safeStorage";
import { LAST_SCOPE_KEY, MATCH_MODE_KEY, QUIZ_MODE_KEY, urlForScopeAndMode } from "./storage";

/** Remembers the chosen map and modes, and keeps the address bar in step with them. */
export function usePersistedPreferences({
  matchMode,
  quizMode,
  scope,
}: {
  matchMode: MatchMode;
  quizMode: QuizMode;
  scope: Scope;
}) {
  useEffect(() => {
    writeStorage(LAST_SCOPE_KEY, JSON.stringify(scope));
  }, [scope]);

  useEffect(() => {
    const nextUrl = urlForScopeAndMode(scope, quizMode);
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;

    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, "", nextUrl);
    }
  }, [quizMode, scope]);

  useEffect(() => {
    writeStorage(QUIZ_MODE_KEY, quizMode);
  }, [quizMode]);

  useEffect(() => {
    writeStorage(MATCH_MODE_KEY, matchMode);
  }, [matchMode]);
}
