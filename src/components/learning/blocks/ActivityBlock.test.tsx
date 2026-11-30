import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { ActivityBlock, isActivityPayload } from "./ActivityBlock";

afterEach(cleanup);

const payload = {
  title: "Build an interrupt handler",
  instructions: "Implement **safe** interrupt handling.",
  expectedOutcome: "A working **handler**.",
  estimatedMinutes: 45,
};

describe("ActivityBlock", () => {
  it("renders instructions and expected outcome through the safe Markdown view", () => {
    const view = render(() => <ActivityBlock payload={payload} />);
    expect(screen.getByRole("heading", { name: "Build an interrupt handler" })).toBeInTheDocument();
    expect(screen.getByText("safe", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText("handler", { selector: "strong" })).toBeInTheDocument();
    expect(view.container.textContent).toContain("About 45 minutes");
  });
  it("does not interpret injected HTML as browser elements", () => {
    const view = render(() => <ActivityBlock payload={{ title: "Task", instructions: "<script>alert(1)</script>" }} />);
    expect(view.container.querySelector("script,iframe")).toBeNull();
  });
  it("rejects malformed saved activity blocks", () => {
    expect(isActivityPayload(payload)).toBe(true);
    expect(isActivityPayload({ ...payload, estimatedMinutes: 0 })).toBe(false);
    expect(isActivityPayload({ ...payload, instructions: "  " })).toBe(false);
    expect(isActivityPayload({ ...payload, html: "<svg />" })).toBe(false);
  });
});
