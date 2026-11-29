import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { WorkspaceContentState } from "./WorkspaceContentState";
import { WorkspacePageHeader } from "./WorkspacePageHeader";

afterEach(cleanup);

describe("Workspace page primitives", () => {
  test("keeps page heading, metadata and primary action accessible", () => {
    render(() => <WorkspacePageHeader title="Study guides" eyebrow="Learning" description="Your curriculum" metadata={<span>3 guides</span>} actions={<a href="/app/learning/new">New guide</a>} />);
    expect(screen.getByRole("heading", { level: 1, name: "Study guides" })).toBeInTheDocument();
    expect(screen.getByText("3 guides")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New guide" })).toHaveAttribute("href", "/app/learning/new");
  });

  test("does not announce a normal empty collection as an error", () => {
    render(() => <WorkspaceContentState title="No guides yet" description="Create a guide to get started." />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("No guides yet")).toBeInTheDocument();
  });

  test("announces failures and preserves the retry action", () => {
    const retry = vi.fn();
    render(() => <WorkspaceContentState kind="error" title="Could not load guides" description="Network unavailable" actions={<button onClick={retry}>Try again</button>} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Network unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
