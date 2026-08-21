import { describe, expect, it } from "vitest";
import { buildBakeoffReport } from "../../../scripts/overture/report";

describe("Overture representative bake-off", () => {
  it("reports the pinned source comparison and editorial survival proof", () => {
    const report = buildBakeoffReport();

    expect(report).toContain("pinned release `2026-08-19.0`");
    expect(report).toContain(
      "| Japan | 47 | 47 | 47 | 86 | Structurally aligned; review |",
    );
    expect(report).toContain(
      "| Indonesia | 33 | 38 | 33 | 75 | Policy/diff review required |",
    );
    expect(report).toContain(
      "The record is placed under Morocco and has no perspective metadata.",
    );
    expect(report).toContain(
      "| CDMX | abbreviation | accepted | editorial-mx-cdmx-answer-policy-v1 |",
    );
    expect(report).toContain(
      "| CMX | administrative-code | rejected | editorial-mx-cdmx-answer-policy-v1 |",
    );
    expect(report).toContain(
      "| D.F. | postal-code | rejected | editorial-mx-cdmx-answer-policy-v1 |",
    );
    expect(report).toContain("Unmatched editorial rejections: 0.");
  });
});
