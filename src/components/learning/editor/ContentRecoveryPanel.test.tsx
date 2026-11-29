import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { ContentRecoveryPanel } from "./ContentRecoveryPanel";

afterEach(cleanup);

describe("ContentRecoveryPanel", () => {
  test("does not discard or check anything on mount; actions are explicit", () => {
    const check = vi.fn();
    const reload = vi.fn();
    render(() => <ContentRecoveryPanel busy={false} checking={false} onCheck={check} onReload={reload} />);
    expect(check).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByText(/unsaved draft remains in this editor/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Check server version" }));
    expect(check).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Reload server content (discard draft)" }));
    expect(reload).toHaveBeenCalledOnce();
  });

  test("reports server revision without claiming the draft was saved", () => {
    render(() => <ContentRecoveryPanel
      busy={false}
      checking={false}
      snapshot={{ revision: "7", blockCount: 3, changedSinceEditorLoad: true }}
      onCheck={() => {}}
      onReload={() => {}}
    />);
    expect(screen.getByRole("status")).toHaveTextContent("revision 7");
    expect(screen.getByRole("status")).toHaveTextContent("different revision");
    expect(screen.queryByText("All changes saved")).not.toBeInTheDocument();
  });

  test("disables destructive or read actions while a save or recovery is pending", () => {
    const check = vi.fn();
    const reload = vi.fn();
    render(() => <ContentRecoveryPanel
      busy
      checking
      onCheck={check}
      onReload={reload}
    />);
    expect(screen.getByRole("button", { name: "Checking…" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Reload server content (discard draft)" })).toBeDisabled();
    expect(check).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });
});
