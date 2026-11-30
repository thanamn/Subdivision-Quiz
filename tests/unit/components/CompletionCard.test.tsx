// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CompletionCard } from "../../../src/components/CompletionCard";

afterEach(cleanup);

function renderCard(overrides: Partial<Parameters<typeof CompletionCard>[0]> = {}) {
  const handlers = {
    onClose: vi.fn(),
    onRestart: vi.fn(),
    onReview: vi.fn(),
    onShare: vi.fn(),
  };

  render(
    <CompletionCard
      completed={12}
      elapsed={125_000}
      findStats={{ hints: 2, reveals: 1, skips: 0, wrong: 3 }}
      label="Testland"
      percent={100}
      quizMode="type"
      total={12}
      {...handlers}
      {...overrides}
    />,
  );

  return handlers;
}

describe("CompletionCard", () => {
  it("summarises the finished run", () => {
    renderCard();

    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Testland" })).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    expect(screen.getByText("2:05")).toBeInTheDocument();
    expect(screen.getByText("12/12")).toBeInTheDocument();
  });

  it("routes each action", async () => {
    const user = userEvent.setup();
    const handlers = renderCard();

    await user.click(screen.getByRole("button", { name: "Share result" }));
    expect(handlers.onShare).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Review answers" }));
    expect(handlers.onReview).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Play again" }));
    expect(handlers.onRestart).toHaveBeenCalledOnce();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(handlers.onClose).toHaveBeenCalledOnce();
  });

  it("offers to exit practice instead of replaying the whole map", async () => {
    const user = userEvent.setup();
    const onExitPractice = vi.fn();
    renderCard({ onExitPractice, practiceActive: true });

    expect(
      screen.queryByRole("button", { name: "Play again" }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Exit practice" }));
    expect(onExitPractice).toHaveBeenCalledOnce();
  });

  it("closes on Escape", async () => {
    const user = userEvent.setup();
    const handlers = renderCard();

    await user.keyboard("{Escape}");
    expect(handlers.onClose).toHaveBeenCalledOnce();
  });
});
