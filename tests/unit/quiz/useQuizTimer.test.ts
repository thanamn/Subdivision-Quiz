// @vitest-environment jsdom

import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useQuizTimer } from "../../../src/quiz/useQuizTimer";

let visibility: DocumentVisibilityState = "visible";

function setVisibility(next: DocumentVisibilityState) {
  visibility = next;
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
  visibility = "visible";
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => visibility,
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useQuizTimer", () => {
  it("pauses elapsed time while the tab is hidden", () => {
    const { result } = renderHook(() => useQuizTimer(false));

    act(() => result.current.startQuizTimer());
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(result.current.elapsed).toBeGreaterThanOrEqual(2_000);

    act(() => setVisibility("hidden"));
    const frozen = result.current.elapsed;

    act(() => {
      vi.advanceTimersByTime(5_000);
    });
    expect(result.current.elapsed).toBe(frozen);

    act(() => setVisibility("visible"));
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current.elapsed).toBeGreaterThan(frozen + 500);
  });
});
