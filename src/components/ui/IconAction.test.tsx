import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { IconAction } from "./IconAction";

afterEach(cleanup);

describe("IconAction", () => {
  test("exposes a visible hint and accessible action name", () => {
    const onClick = vi.fn();
    const view = render(() => (
      <IconAction label="Edit profile" onClick={onClick}>
        <span aria-hidden="true">✎</span>
      </IconAction>
    ));
    const button = view.getByRole("button", { name: "Edit profile" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("title", "Edit profile");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test("forwards expanded state and respects disabled", () => {
    const onClick = vi.fn();
    const view = render(() => (
      <IconAction label="Expand sidebar" aria-controls="sidebar" aria-expanded={false} disabled onClick={onClick}>
        <span aria-hidden="true">☰</span>
      </IconAction>
    ));
    const button = view.getByRole("button", { name: "Expand sidebar" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveAttribute("aria-controls", "sidebar");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
