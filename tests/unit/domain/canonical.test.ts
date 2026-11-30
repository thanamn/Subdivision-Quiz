import { describe, expect, it } from "vitest";
import {
  applyNameOverlay,
  classifyNameCandidateKind,
  isQuizAnswerCandidate,
  resolveCanonicalValue,
  validateTypedNames,
  type TypedNameCandidate,
} from "../../../src/domain/canonical";
import { validateFoundationDocuments } from "../../../scripts/canonical/validate";

const source = [{ sourceId: "test-source", retrievedAt: "2026-08-22" }];

function candidate(
  value: string,
  kind: TypedNameCandidate["kind"],
  acceptedAsAnswer = true,
): TypedNameCandidate {
  return {
    value,
    kind,
    acceptedAsAnswer,
    displayEligible: kind === "canonical",
    provenance: source,
  };
}

describe("typed canonical names", () => {
  it("classifies stored postal, ISO, and code-tail values semantically", () => {
    const context = {
      identifiers: [
        { system: "iso-3166-2" as const, value: "US-CA" },
        { system: "official" as const, value: "MX-CMX" },
      ],
      postalCodes: ["CA", "N.D.", "DF"],
    };

    expect(classifyNameCandidateKind("CA", "alternate", context)).toBe(
      "postal-code",
    );
    expect(classifyNameCandidateKind("N.D.", "abbreviation", context)).toBe(
      "postal-code",
    );
    expect(classifyNameCandidateKind("US-CA", "alternate", context)).toBe(
      "iso-code",
    );
    expect(classifyNameCandidateKind("CMX", "alternate", context)).toBe(
      "administrative-code",
    );
    expect(classifyNameCandidateKind("MX-CMX", "alternate", context)).toBe(
      "administrative-code",
    );
    expect(classifyNameCandidateKind("DF", "alternate", context)).toBe(
      "postal-code",
    );
  });

  it("does not reject genuine short names based on length", () => {
    expect(classifyNameCandidateKind("Å", "canonical")).toBe("canonical");
    expect(classifyNameCandidateKind("Nan", "canonical")).toBe("canonical");
  });

  it("rejects code kinds by default and permits an explicit curated exception", () => {
    expect(isQuizAnswerCandidate(candidate("MX-CMX", "iso-code"))).toBe(false);
    expect(isQuizAnswerCandidate(candidate("CDMX", "abbreviation"))).toBe(true);

    const curatedCode = {
      ...candidate("ABC", "administrative-code"),
      editorialDecision: {
        decision: "accept" as const,
        reason: "This code is also a genuinely established name.",
        reviewedAt: "2026-08-22",
      },
    };
    expect(isQuizAnswerCandidate(curatedCode)).toBe(true);
    expect(validateTypedNames([candidate("MX-CMX", "iso-code")])).toEqual([
      "Code-like name requires an explicit editorial acceptance: MX-CMX",
    ]);
    expect(validateTypedNames([curatedCode])).toEqual([]);
  });

  it("reapplies additions and rejections after an upstream refresh", () => {
    const overlay = {
      add: [
        {
          ...candidate("CDMX", "abbreviation"),
          displayEligible: false,
        },
      ],
      reject: [
        {
          value: "CMX",
          kind: "administrative-code" as const,
          reason: "Administrative code tail, not a name.",
        },
      ],
    };
    const refreshedNames = [
      candidate("Ciudad de México", "canonical"),
      candidate("Mexico City", "common"),
      candidate("CMX", "administrative-code"),
    ];

    const applied = applyNameOverlay(refreshedNames, overlay, {
      id: "mx-cdmx-policy",
      reviewedAt: "2026-08-22",
    });

    expect(
      applied.names.find((name) => name.value === "CDMX"),
    ).toMatchObject({
      acceptedAsAnswer: true,
      editorialDecision: { decision: "accept", decisionId: "mx-cdmx-policy" },
    });
    expect(applied.names.find((name) => name.value === "CMX")).toMatchObject({
      acceptedAsAnswer: false,
      editorialDecision: { decision: "reject", decisionId: "mx-cdmx-policy" },
    });
    expect(applied.unmatchedRejections).toEqual([]);
  });
});

describe("canonical precedence", () => {
  it("uses the declared precedence and reports equal-level conflicts", () => {
    const resolved = resolveCanonicalValue([
      { value: "legacy", layer: "legacy-fallback", sourceId: "natural-earth" },
      { value: "source", layer: "overture-candidate", sourceId: "overture" },
      { value: "curated", layer: "editorial-decision", sourceId: "decision-a" },
    ]);
    expect(resolved).toMatchObject({
      value: "curated",
      layer: "editorial-decision",
      sourceIds: ["decision-a"],
      conflicts: [],
    });

    const conflict = resolveCanonicalValue([
      { value: 34, layer: "jurisdiction-policy", sourceId: "policy-a" },
      { value: 63, layer: "jurisdiction-policy", sourceId: "policy-b" },
      { value: 34, layer: "overture-candidate", sourceId: "overture" },
    ]);
    expect(conflict.value).toBe(34);
    expect(conflict.conflicts).toEqual([
      { value: 63, layer: "jurisdiction-policy", sourceId: "policy-b" },
    ]);
  });
});

describe("canonical foundation documents", () => {
  it("validates schemas, source references, and editorial semantics", () => {
    const result = validateFoundationDocuments();

    expect(result.issues).toEqual([]);
    expect(result).toMatchObject({
      documentCount: 407,
      recordCount: 3579,
      decisionCount: 2,
      policyCount: 5,
      mediaCount: 0,
      sourceCount: 8,
      bakeoffJurisdictionCount: 9,
      bakeoffDivisionCount: 254,
      outlineCount: 2,
    });
  });
});
