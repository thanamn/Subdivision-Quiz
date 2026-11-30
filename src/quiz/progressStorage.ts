import { readStorage, removeStorage, writeStorage } from "../app/safeStorage";
import { cloneFindStats, EMPTY_FIND_STATS } from "./quizTypes";
import type { FindStats, QuizMode } from "./quizTypes";

export function progressStorageKey(key: string, mode: QuizMode) {
  return mode === "type"
    ? `subdivision-quiz:progress:${key}`
    : `subdivision-quiz:find-progress:${key}`;
}

function elapsedStorageKey(progressKey: string) {
  return `${progressKey}:elapsed`;
}

export type LoadedProgress = {
  findStats: FindStats;
  guessed: Set<string>;
  hasStarted: boolean;
  revealedIds: Set<string>;
};

/** How many units have a saved answer in a scope, for the picker's progress rings. */
export function loadProgressCount(key: string, quizMode: QuizMode) {
  try {
    const progress = loadProgress(progressStorageKey(key, quizMode), quizMode);
    return new Set([...progress.guessed, ...progress.revealedIds]).size;
  } catch {
    return 0;
  }
}

export function loadProgress(progressKey: string, quizMode: QuizMode): LoadedProgress {
  const raw = readStorage(progressKey);
  const saved = raw ? JSON.parse(raw) : quizMode === "type" ? [] : {};

  if (quizMode === "type") {
    const typedProgress = Array.isArray(saved) ? (saved as string[]) : [];
    return {
      findStats: EMPTY_FIND_STATS,
      guessed: new Set(typedProgress),
      hasStarted: typedProgress.length > 0,
      revealedIds: new Set(),
    };
  }

  const findProgress = saved as {
    correct?: string[];
    revealed?: string[];
    stats?: Partial<FindStats>;
  };
  const correct = Array.isArray(findProgress.correct) ? findProgress.correct : [];
  const revealed = Array.isArray(findProgress.revealed) ? findProgress.revealed : [];
  const stats = cloneFindStats(findProgress.stats);

  return {
    findStats: stats,
    guessed: new Set(correct),
    hasStarted: Boolean(
      correct.length ||
        revealed.length ||
        stats.wrong ||
        stats.hints ||
        stats.reveals ||
        stats.skips,
    ),
    revealedIds: new Set(revealed),
  };
}

export function saveProgress({
  findStats,
  guessed,
  progressKey,
  quizMode,
  revealedIds,
}: {
  findStats: FindStats;
  guessed: Set<string>;
  progressKey: string;
  quizMode: QuizMode;
  revealedIds: Set<string>;
}) {
  const payload =
    quizMode === "type"
      ? [...guessed]
      : {
          correct: [...guessed],
          revealed: [...revealedIds],
          stats: findStats,
        };

  writeStorage(progressKey, JSON.stringify(payload));
}

/** Elapsed quiz time lives beside the progress so the progress payload keeps its shape. */
export function loadElapsed(progressKey: string) {
  const value = Number(readStorage(elapsedStorageKey(progressKey)));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

export function saveElapsed(progressKey: string, elapsedMs: number) {
  // Zero removes the entry so a reset can never be undone by a late save.
  if (elapsedMs > 0) {
    writeStorage(elapsedStorageKey(progressKey), String(Math.floor(elapsedMs)));
  } else {
    removeStorage(elapsedStorageKey(progressKey));
  }
}

export function clearProgress(progressKey: string) {
  removeStorage(progressKey);
  removeStorage(elapsedStorageKey(progressKey));
}
