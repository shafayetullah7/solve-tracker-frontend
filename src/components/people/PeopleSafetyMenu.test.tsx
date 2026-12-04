import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { PeopleSafetyMenu } from "./PeopleSafetyMenu";

afterEach(cleanup);

describe("PeopleSafetyMenu", () => {
  test("report disclosure exposes its state and a labelled reason field", () => {
    const view = render(() => (
      <PeopleSafetyMenu onBlock={vi.fn().mockResolvedValue(undefined)}
        onReport={vi.fn().mockResolvedValue(undefined)} />
    ));
    const toggle = view.getByRole("button", { name: /report/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(view.queryByRole("textbox", { name: "Reason for report" })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveAttribute("aria-controls", "people-report-panel");
    expect(view.getByRole("textbox", { name: "Reason for report" })).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });
});
