// @vitest-environment jsdom

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FindPrompt } from "../../../src/quiz/find/FindPrompt";

describe("FindPrompt", () => {
  it("uses the full card width when the target has no media", () => {
    render(
      <FindPrompt
        currentTargetMedia={undefined}
        findPromptDetail="Island in the Caribbean"
        findPromptTitle="North Caicos"
      />,
    );

    const prompt = screen.getByText("North Caicos").closest(".find-prompt");

    expect(prompt).toHaveClass("is-text-only");
    expect(prompt).not.toHaveClass("has-media");
    expect(prompt?.querySelector("img, svg")).not.toBeInTheDocument();
  });
});
