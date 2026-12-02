import { useCallback, useEffect, useRef, useState } from "react";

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
  const [startedAt, setStartedAtState] = useState<number | null>(null);
  // Time played in earlier sessions of the same quiz, restored from storage.
  const [carriedMs, setCarriedMs] = useState(0);
  const [now, setNow] = useState(Date.now());
  const startedAtRef = useRef<number | null>(null);
  const wasRunningBeforeHideRef = useRef(false);

  const setStartedAt = useCallback((value: number | null) => {
    startedAtRef.current = value;
    setStartedAtState(value);
  }, []);

  useEffect(() => {
    if (!startedAt || complete) {
      return undefined;
    }

    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, complete]);

  // Time spent in another tab is not quiz time: freeze the clock on hide and
  // resume it when the player comes back.
  useEffect(() => {
    if (typeof document === "undefined") {
      return undefined;
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        const started = startedAtRef.current;
        if (!started) {
          return;
        }

        const at = Date.now();
        setCarriedMs((current) => current + Math.max(0, at - started));
        setStartedAt(null);
        setNow(at);
        wasRunningBeforeHideRef.current = true;
        return;
      }

      if (wasRunningBeforeHideRef.current) {
        const at = Date.now();
        setStartedAt(at);
        setNow(at);
        wasRunningBeforeHideRef.current = false;
      }
    }

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [setStartedAt]);

  const startQuizTimer = useCallback(() => {
    setStartedAt(startedAtRef.current ?? Date.now());
  }, [setStartedAt]);

  const restoreQuizTimer = useCallback(
    (elapsedMs: number, running: boolean) => {
      const restoredAt = Date.now();
      const hidden =
        typeof document !== "undefined" && document.visibilityState === "hidden";
      setCarriedMs(Math.max(0, elapsedMs));
      setStartedAt(running && !hidden ? restoredAt : null);
      setNow(restoredAt);
      wasRunningBeforeHideRef.current = running && hidden;
    },
    [setStartedAt],
  );

  const resetQuizTimer = useCallback(() => {
    setStartedAt(null);
    setCarriedMs(0);
    setNow(Date.now());
    wasRunningBeforeHideRef.current = false;
  }, [setStartedAt]);

  return {
    elapsed: carriedMs + (startedAt ? Math.max(0, now - startedAt) : 0),
    resetQuizTimer,
    restoreQuizTimer,
    running: Boolean(startedAt),
    startQuizTimer,
  };
}
