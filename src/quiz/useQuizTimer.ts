import { useCallback, useEffect, useState } from "react";

export function formatDuration(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function useQuizTimer(complete: boolean) {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  // Time played in earlier sessions of the same quiz, restored from storage.
  const [carriedMs, setCarriedMs] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (!startedAt || complete) {
      return undefined;
    }

    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, complete]);

  const startQuizTimer = useCallback(() => {
    setStartedAt((current) => current ?? Date.now());
  }, []);

  const restoreQuizTimer = useCallback((elapsedMs: number, running: boolean) => {
    const restoredAt = Date.now();
    setCarriedMs(Math.max(0, elapsedMs));
    setStartedAt(running ? restoredAt : null);
    setNow(restoredAt);
  }, []);

  const resetQuizTimer = useCallback(() => {
    setStartedAt(null);
    setCarriedMs(0);
    setNow(Date.now());
  }, []);

  return {
    elapsed: carriedMs + (startedAt ? Math.max(0, now - startedAt) : 0),
    resetQuizTimer,
    restoreQuizTimer,
    running: Boolean(startedAt),
    startQuizTimer,
  };
}
