// @vitest-environment jsdom

import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompletedList } from "../../../src/components/CompletedList";
import type { SubdivisionFeature } from "../../../src/domain/types";

afterEach(cleanup);

function makeFeature(id: string, name: string): SubdivisionFeature {
  return {
    type: "Feature",
    id,
    geometry: {
      type: "Point",
      coordinates: [0, 0],
    },
    properties: {
      adm1Code: id,
      aliases: [name],
      colorIndex: 0,
      country: "Testland",
      countryCode: "TST",
      id,
      localNames: [],
      name,
      nativeNames: [],
      region: "Test Region",
      subregion: "Test Subregion",
      type: "Province",
      typeEn: "Province",
    },
  };
}

function renderList(overrides: Partial<Parameters<typeof CompletedList>[0]> = {}) {
  return render(
    <CompletedList
      complete={false}
      completedReviewCount={0}
      completedReviewFeatures={[]}
      gaveUp={false}
      mediaLookup={{}}
      missingCount={0}
      missingFeatures={[]}
      onLocate={vi.fn()}
      quizMode="find"
      revealedIds={new Set()}
      setActiveId={vi.fn()}
      {...overrides}
    />,
  );
}

function answerCount(container: HTMLElement) {
  return container.querySelectorAll(".answer-list .answer-list-copy").length;
}

describe("CompletedList", () => {
  it("renders missing answers with the full count", () => {
    renderList({
      gaveUp: true,
      missingCount: 4560,
      missingFeatures: [makeFeature("alpha", "Alpha")],
    });

    expect(screen.getByRole("heading", { name: "Missing" })).toBeInTheDocument();
    expect(screen.getByText("Alpha")).toBeInTheDocument();
    expect(screen.getByText("4,560")).toBeInTheDocument();
  });

  it("pages through a long list instead of truncating it", async () => {
    const user = userEvent.setup();
    const features = Array.from({ length: 100 }, (_, index) =>
      makeFeature(`id-${index}`, `Alpha ${index}`),
    );
    const { container } = renderList({
      completedReviewCount: 100,
      completedReviewFeatures: features,
    });

    expect(answerCount(container)).toBe(80);

    await user.click(screen.getByRole("button", { name: "Show 20 more" }));
    expect(answerCount(container)).toBe(100);
  });

  it("searches names and countries", async () => {
    const user = userEvent.setup();
    const { container } = renderList({
      completedReviewCount: 2,
      completedReviewFeatures: [
        makeFeature("alpha", "Alpha"),
        makeFeature("beta", "Beta"),
      ],
    });

    await user.type(screen.getByPlaceholderText("Search answers"), "beta");

    expect(answerCount(container)).toBe(1);
    expect(screen.getByText("Beta")).toBeInTheDocument();
  });

  it("filters found from revealed answers", async () => {
    const user = userEvent.setup();
    const found = makeFeature("found", "Found Place");
    const revealed = makeFeature("revealed", "Revealed Place");
    const { container } = renderList({
      completedReviewCount: 2,
      completedReviewFeatures: [found, revealed],
      revealedIds: new Set(["revealed"]),
    });

    const filters = screen.getByRole("group", { name: "Review filter" });
    await user.click(within(filters).getByRole("button", { name: /Revealed/ }));

    expect(answerCount(container)).toBe(1);
    expect(screen.getByText("Revealed Place")).toBeInTheDocument();
    expect(screen.queryByText("Found Place")).not.toBeInTheDocument();
  });
});
