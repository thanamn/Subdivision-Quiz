// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  initialQuizMode,
  initialScope,
  initialTutorialOpen,
  LAST_SCOPE_KEY,
  QUIZ_MODE_KEY,
  urlForScopeAndMode,
} from "../../../src/app/storage";
import { readStorage, removeStorage, writeStorage } from "../../../src/app/safeStorage";

function setUrl(search: string) {
  window.history.pushState(null, "", `/${search}`);
}

beforeEach(() => {
  window.localStorage.clear();
  setUrl("");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("initialQuizMode", () => {
  it("lets an explicit URL mode override the saved preference", () => {
    window.localStorage.setItem(QUIZ_MODE_KEY, "find");
    setUrl("?mode=type");
    expect(initialQuizMode()).toBe("type");

    window.localStorage.setItem(QUIZ_MODE_KEY, "type");
    setUrl("?mode=find");
    expect(initialQuizMode()).toBe("find");
  });

  it("falls back to the saved preference, then to Type", () => {
    expect(initialQuizMode()).toBe("type");

    window.localStorage.setItem(QUIZ_MODE_KEY, "find");
    expect(initialQuizMode()).toBe("find");

    setUrl("?mode=nonsense");
    expect(initialQuizMode()).toBe("find");
  });
});

describe("initialScope", () => {
  it("uses an explicit world scope instead of the remembered one", () => {
    window.localStorage.setItem(
      LAST_SCOPE_KEY,
      JSON.stringify({ kind: "country", value: "JPN" }),
    );
    setUrl("?scope=world&mode=type");

    expect(initialScope()).toEqual({ kind: "world", value: "world" });
  });

  it("still prefers country and region URL values", () => {
    setUrl("?country=jpn");
    expect(initialScope()).toEqual({ kind: "country", value: "JPN" });

    setUrl("?country=cl&level=province");
    expect(initialScope()).toEqual({
      kind: "country",
      value: "CL",
      level: "province",
    });

    setUrl("?region=Oceania");
    expect(initialScope()).toEqual({ kind: "region", value: "Oceania" });
  });

  it("falls back to the remembered scope and survives corrupt data", () => {
    window.localStorage.setItem(
      LAST_SCOPE_KEY,
      JSON.stringify({ kind: "country", value: "MEX" }),
    );
    expect(initialScope()).toEqual({ kind: "country", value: "MEX" });

    window.localStorage.setItem(LAST_SCOPE_KEY, "{not json");
    expect(initialScope()).toEqual({ kind: "world", value: "world" });
  });
});

describe("urlForScopeAndMode", () => {
  it("round-trips every scope kind through the URL", () => {
    const scopes = [
      { kind: "world", value: "world" },
      { kind: "region", value: "Oceania" },
      { kind: "country", value: "JPN" },
      { kind: "country", value: "CL", level: "province" },
    ] as const;

    for (const scope of scopes) {
      const url = urlForScopeAndMode(scope, "find");
      window.history.pushState(null, "", url);
      expect(initialScope()).toEqual(scope);
      expect(initialQuizMode()).toBe("find");
    }
  });

  it("writes an explicit world scope", () => {
    expect(urlForScopeAndMode({ kind: "world", value: "world" }, "type")).toBe(
      "/?scope=world&mode=type",
    );
  });
});

describe("safe storage", () => {
  function breakStorage() {
    const blocked = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(blocked);
  }

  it("never throws when storage is blocked", () => {
    breakStorage();

    expect(readStorage("anything")).toBeNull();
    expect(writeStorage("anything", "value")).toBe(false);
    expect(() => removeStorage("anything")).not.toThrow();
  });

  it("keeps the startup helpers working without storage", () => {
    breakStorage();

    expect(initialQuizMode()).toBe("type");
    expect(initialScope()).toEqual({ kind: "world", value: "world" });
    expect(initialTutorialOpen()).toBe(true);
  });
});
