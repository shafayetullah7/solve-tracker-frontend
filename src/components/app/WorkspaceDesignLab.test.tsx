import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";
import { WorkspaceDesignLab } from "./WorkspaceDesignLab";

afterEach(cleanup);

describe("WorkspaceDesignLab", () => {
  test("renders the design system and demonstrates recoverable content states", async () => {
    render(() => <WorkspaceDesignLab />);
    expect(screen.getByRole("heading", { name: "Workspace design lab" })).toBeInTheDocument();
    expect(screen.getByText("Embedded systems foundations")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "empty" }));
    await flush();
    expect(screen.getByText("Nothing here yet")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "error" }));
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load this example.");

    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await flush();
    expect(screen.getByText("Embedded systems foundations")).toBeInTheDocument();
  });

  test("demonstrates accessible controls and validation", async () => {
    render(() => <WorkspaceDesignLab />);
    expect(screen.getByRole("button", { name: "Disabled" })).toBeDisabled();
    expect(screen.getByRole("textbox", { name: /Invalid field/ })).toHaveAttribute("aria-invalid", "true");
    fireEvent.click(screen.getByRole("button", { name: "secondary" }));
    await flush();
    expect(screen.getByRole("status")).toHaveTextContent("secondary selected");
    expect(screen.getByRole("progressbar", { name: "Example progress" })).toHaveAttribute("aria-valuenow", "35");
  });
});
