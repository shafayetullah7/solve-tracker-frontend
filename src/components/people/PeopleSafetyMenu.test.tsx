import { cleanup, fireEvent, render, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { PeopleSafetyMenu } from "./PeopleSafetyMenu";

afterEach(cleanup);

describe("PeopleSafetyMenu", () => {
  test("report disclosure exposes its state and a labelled reason field", async () => {
    const view = render(() => (
      <PeopleSafetyMenu onBlock={vi.fn().mockResolvedValue(undefined)}
        onReport={vi.fn().mockResolvedValue(undefined)} />
    ));
    const toggle = view.getByRole("button", { name: /report/i });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(view.queryByRole("textbox", { name: "Reason for report" })).not.toBeInTheDocument();
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "true"));
    const controlledId = toggle.getAttribute("aria-controls");
    expect(controlledId).toMatch(/^people-report-panel-/);
    expect(document.getElementById(controlledId!)).toBeInTheDocument();
    expect(view.getByRole("textbox", { name: "Reason for report" })).toBeInTheDocument();
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "false"));
    await waitFor(() => expect(view.queryByRole("textbox", { name: "Reason for report" })).not.toBeInTheDocument());
  });
  test("uses unique label and disclosure IDs across multiple instances", async () => {
    const view = render(() => (
      <>
        <PeopleSafetyMenu onBlock={vi.fn().mockResolvedValue(undefined)}
          onReport={vi.fn().mockResolvedValue(undefined)} />
        <PeopleSafetyMenu onBlock={vi.fn().mockResolvedValue(undefined)}
          onReport={vi.fn().mockResolvedValue(undefined)} />
      </>
    ));
    const toggles = view.getAllByRole("button", { name: /report/i });
    const ids = toggles.map((toggle) => toggle.getAttribute("aria-controls"));
    expect(ids[0]).not.toBe(ids[1]);
    toggles.forEach((toggle) => fireEvent.click(toggle));
    const fields = await view.findAllByRole("textbox", { name: "Reason for report" });
    expect(fields).toHaveLength(2);
    expect(fields[0].id).not.toBe(fields[1].id);
  });

});
