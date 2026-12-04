import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ReadingFormatToolbar } from "./ReadingFormatToolbar";

afterEach(cleanup);

describe("ReadingFormatToolbar", () => {
  test("labels compact controls and sends the selected command", () => {
    const onFormat = vi.fn();
    const view = render(() => <ReadingFormatToolbar onFormat={onFormat} />);
    const toolbar = view.getByRole("toolbar", { name: "Reading text formatting" });
    expect(toolbar).toBeInTheDocument();
    const bold = view.getByRole("button", { name: "Bold selection" });
    expect(bold).toHaveAttribute("title", "Bold selection");
    fireEvent.click(bold);
    expect(onFormat).toHaveBeenCalledWith("bold");
    expect(view.getByRole("button", { name: "Insert an HTTPS link" })).toBeInTheDocument();
  });

  test("disables all formatting commands while busy", () => {
    const view = render(() => <ReadingFormatToolbar onFormat={vi.fn()} disabled />);
    for (const button of view.getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
  });
});
