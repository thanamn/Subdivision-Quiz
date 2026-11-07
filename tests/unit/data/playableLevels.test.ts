import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { validatePlayableLevels } from "../../../scripts/canonical/validate";

const root = path.resolve(__dirname, "../../..");
const ledger = () =>
  JSON.parse(
    readFileSync(path.join(root, "data/canonical/policies/playable-levels.json"), "utf8"),
  ) as { countries: Array<Record<string, unknown>> };

function issuesFor(document: unknown) {
  const issues: Array<{ file: string; message: string }> = [];
  validatePlayableLevels(root, document as Record<string, unknown>, issues);
  return issues.map((issue) => issue.message);
}

describe("playable-level ledger", () => {
  it("matches the lists the app serves", () => {
    expect(issuesFor(ledger())).toEqual([]);
  });

  it("fails when a country's count drifts from the ledger", () => {
    const document = ledger();
    const japan = document.countries.find((country) => country.code === "JPN");
    japan!.expectedCount = 46;

    expect(issuesFor(document)).toEqual([
      expect.stringContaining("JPN (Japan) has 47 subdivisions but the ledger expects 46"),
    ]);
  });

  it("fails when a list has no ledger entry or the ledger names a missing list", () => {
    const document = ledger();
    document.countries = document.countries.filter((country) => country.code !== "JPN");
    document.countries.push({ code: "ZZZ", name: "Nowhere", expectedCount: 3 });

    const messages = issuesFor(document);
    expect(messages).toEqual(
      expect.arrayContaining([
        expect.stringContaining("ZZZ is in the ledger but the app has no list for it"),
        expect.stringContaining("JPN has a list in the app but no ledger entry"),
      ]),
    );
  });

  it("requires exceptions to name the official level they differ from", () => {
    const document = ledger();
    const uk = document.countries.find((country) => country.code === "GBR");
    delete uk!.officialLevel;

    expect(issuesFor(document)).toEqual([
      expect.stringContaining("GBR is a documented exception but names no officialLevel"),
    ]);
  });

  it("records every audited problem class explicitly", () => {
    const statusOf = (code: string) =>
      ledger().countries.find((country) => country.code === code)?.status;

    expect(statusOf("IDN")).toBe("official-first-level");
    expect(statusOf("GBR")).toBe("documented-exception");
    expect(statusOf("SVN")).toBe("official-first-level");
    expect(statusOf("AZE")).toBe("pending-mixed-levels");
    expect(statusOf("FRA")).toBe("pending-finer-level");
    expect(statusOf("TWN")).toBe("special-unaudited");
  });
});
