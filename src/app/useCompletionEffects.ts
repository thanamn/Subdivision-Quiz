import { useCallback, useEffect, useRef, useState } from "react";
import type { Scope } from "../domain/types";
import { countryCompletionNotice, type CountryCompletionSummary } from "./featureLists";

type CompletionState = {
  progressKey: string | null;
  ready: boolean;
  wasComplete: boolean;
};

type CountryCompletionState = {
  completedCodes: Set<string>;
  progressKey: string | null;
  ready: boolean;
};

/**
 * The celebrations: confetti when a quiz is finished, and a glow plus notice
 * when one country inside a bigger map is finished. Both only fire on a real
 * transition, never when saved progress is restored.
 */
export function useCompletionEffects({
  complete,
  countryCompletionSummaries,
  currentProgressKey,
  gaveUp,
  progressKey,
  progressReady,
  scopeKind,
  setNotice,
  total,
}: {
  complete: boolean;
  countryCompletionSummaries: CountryCompletionSummary[];
  currentProgressKey: string;
  gaveUp: boolean;
  progressKey: string | null;
  progressReady: boolean;
  scopeKind: Scope["kind"];
  setNotice: (notice: string) => void;
  total: number;
}) {
  const completionStateRef = useRef<CompletionState>({
    progressKey: null,
    ready: false,
    wasComplete: false,
  });
  const countryCompletionStateRef = useRef<CountryCompletionState>({
    completedCodes: new Set(),
    progressKey: null,
    ready: false,
  });
  const [confettiRun, setConfettiRun] = useState(0);
  const [completedCountryGlow, setCompletedCountryGlow] = useState({
    codes: [] as string[],
    run: 0,
  });
  const clearCountryGlow = useCallback(
    () => setCompletedCountryGlow((current) => ({ codes: [], run: current.run })),
    [],
  );

  useEffect(() => {
    if (!progressReady || progressKey !== currentProgressKey || !total) {
      completionStateRef.current = {
        progressKey: currentProgressKey,
        ready: false,
        wasComplete: complete,
      };
      return;
    }

    const previous = completionStateRef.current;

    if (previous.progressKey !== currentProgressKey || !previous.ready) {
      completionStateRef.current = {
        progressKey: currentProgressKey,
        ready: true,
        wasComplete: complete,
      };
      return;
    }

    if (complete && !previous.wasComplete && !gaveUp) {
      setConfettiRun((current) => current + 1);
    }

    completionStateRef.current = {
      progressKey: currentProgressKey,
      ready: true,
      wasComplete: complete,
    };
  }, [complete, currentProgressKey, gaveUp, progressKey, progressReady, total]);

  useEffect(() => {
    const completedCountries = countryCompletionSummaries.filter(
      (country) => country.total > 0 && country.completed >= country.total,
    );
    const completedCodes = new Set(completedCountries.map((country) => country.code));

    if (
      !progressReady ||
      progressKey !== currentProgressKey ||
      !total ||
      scopeKind === "country"
    ) {
      countryCompletionStateRef.current = {
        completedCodes,
        progressKey: currentProgressKey,
        ready: false,
      };
      return;
    }

    const previous = countryCompletionStateRef.current;

    if (previous.progressKey !== currentProgressKey || !previous.ready) {
      countryCompletionStateRef.current = {
        completedCodes,
        progressKey: currentProgressKey,
        ready: true,
      };
      return;
    }

    const newlyCompletedCountries = completedCountries
      .filter((country) => !previous.completedCodes.has(country.code))
      .sort((a, b) => a.name.localeCompare(b.name));

    if (newlyCompletedCountries.length && !complete && !gaveUp) {
      setNotice(countryCompletionNotice(newlyCompletedCountries));
      setCompletedCountryGlow((current) => ({
        codes: newlyCompletedCountries.map((country) => country.code),
        run: current.run + 1,
      }));
    }

    countryCompletionStateRef.current = {
      completedCodes,
      progressKey: currentProgressKey,
      ready: true,
    };
  }, [
    complete,
    countryCompletionSummaries,
    currentProgressKey,
    gaveUp,
    progressKey,
    progressReady,
    scopeKind,
    setNotice,
    total,
  ]);

  return { clearCountryGlow, completedCountryGlow, confettiRun };
}
