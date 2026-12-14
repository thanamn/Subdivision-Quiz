import type { Scope } from "../domain/types";
import type { QuizMode } from "../quiz/quizTypes";
import { readStorage } from "./safeStorage";

export const LAST_SCOPE_KEY = "subdivision-quiz:last-scope";
export const MATCH_MODE_KEY = "subdivision-quiz:match-mode";
export const QUIZ_MODE_KEY = "subdivision-quiz:quiz-mode";
export const TUTORIAL_KEY = "subdivision-quiz:tutorial-dismissed:v2";
export const THEME_KEY = "subdivision-quiz:theme";
export const SPELLING_HELP_KEY = "subdivision-quiz:spelling-help";

export type Theme = "light" | "dark";

export function initialSpellingHelp() {
  if (typeof window === "undefined") {
    return false;
  }

  return readStorage(SPELLING_HELP_KEY) === "1";
}

export function initialTheme(): Theme {
  if (typeof window === "undefined") {
    return "light";
  }

  const saved = readStorage(THEME_KEY);
  if (saved === "light" || saved === "dark") {
    return saved;
  }

  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

const WORLD_SCOPE: Scope = { kind: "world", value: "world" };

export function initialScope(): Scope {
  if (typeof window === "undefined") {
    return WORLD_SCOPE;
  }

  const params = new URLSearchParams(window.location.search);
  const country = params.get("country");
  const level = params.get("level");
  const region = params.get("region");
  const collection = params.get("collection");

  if (country) {
    return {
      kind: "country",
      value: country.toUpperCase(),
      ...(level ? { level } : {}),
    };
  }

  if (region) {
    return { kind: "region", value: region };
  }

  if (collection) {
    return { kind: "collection", value: collection };
  }

  // An explicit scope in the URL always wins over the remembered one.
  if (params.get("scope") === "world") {
    return WORLD_SCOPE;
  }

  try {
    const saved = readStorage(LAST_SCOPE_KEY);
    if (saved) {
      return JSON.parse(saved) as Scope;
    }
  } catch {
    return WORLD_SCOPE;
  }

  return WORLD_SCOPE;
}

export function initialQuizMode(): QuizMode {
  if (typeof window === "undefined") {
    return "type";
  }

  // An explicit mode in the URL always wins over the remembered preference.
  const urlMode = new URLSearchParams(window.location.search).get("mode");
  if (urlMode === "type" || urlMode === "find") {
    return urlMode;
  }

  return readStorage(QUIZ_MODE_KEY) === "find" ? "find" : "type";
}

export function urlForScopeAndMode(scope: Scope, mode: QuizMode) {
  const params = new URLSearchParams();

  if (scope.kind === "country") {
    params.set("country", scope.value);
    if (scope.level) {
      params.set("level", scope.level);
    }
  } else if (scope.kind === "region") {
    params.set("region", scope.value);
  } else if (scope.kind === "collection") {
    params.set("collection", scope.value);
  } else {
    params.set("scope", "world");
  }

  params.set("mode", mode);

  return `${window.location.pathname}?${params.toString()}${window.location.hash}`;
}

export function initialTutorialOpen() {
  if (typeof window === "undefined") {
    return false;
  }

  return readStorage(TUTORIAL_KEY) !== "1";
}
