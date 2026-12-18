import { cleanup, fireEvent, render, waitFor } from "@solidjs/testing-library";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { GuideManageMenu } from "./GuideManageMenu";

const guide = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Algorithms",
  metadataRevision: "3",
  archivedAt: null as string | null,
};

beforeAll(() => {
  // jsdom has no modal dialog support.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(cleanup);

function setup(overrides: { archivedAt?: string | null; publishedAt?: string | null; fail?: boolean } = {}) {
  const api = {
    remove: overrides.fail ? vi.fn().mockRejectedValue(new Error("Guide metadata changed.")) : vi.fn().mockResolvedValue(undefined),
    lifecycle: vi.fn().mockResolvedValue({ resourceId: guide.id, replayed: false }),
  };
  const handlers = { onChanged: vi.fn(), onDeleted: vi.fn(), onError: vi.fn() };
  const view = render(() => (
    <GuideManageMenu api={api as never} guide={{ ...guide, archivedAt: overrides.archivedAt ?? null }}
      publishedAt={overrides.publishedAt ?? null} {...handlers} />
  ));
  return { view, api, ...handlers };
}

describe("GuideManageMenu", () => {
  test("delete confirms, moves the guide to Trash, then reports it", async () => {
    const { view, api, onDeleted } = setup();
    await fireEvent.click(view.getByRole("button", { name: "Delete guide" }));
    expect(api.remove).not.toHaveBeenCalled();
    expect(view.getByText("You can restore it from Trash for 30 days.")).toBeInTheDocument();
    await fireEvent.click(view.getByRole("button", { name: "Move to Trash" }));
    await waitFor(() => expect(onDeleted).toHaveBeenCalledTimes(1));
    expect(api.remove).toHaveBeenCalledWith(guide.id, expect.objectContaining({ expectedMetadataRevision: "3" }));
  });

  test("deleting a public guide says it is unpublished", async () => {
    const { view } = setup({ publishedAt: "2026-01-01T00:00:00.000Z" });
    await fireEvent.click(view.getByRole("button", { name: "Delete guide" }));
    expect(view.getByRole("button", { name: "Unpublish and move to Trash" })).toBeInTheDocument();
  });

  test("a failed delete reports the error and stays on the page", async () => {
    const { view, onDeleted, onError } = setup({ fail: true });
    await fireEvent.click(view.getByRole("button", { name: "Delete guide" }));
    await fireEvent.click(view.getByRole("button", { name: "Move to Trash" }));
    await waitFor(() => expect(onError).toHaveBeenCalledWith("Guide metadata changed."));
    expect(onDeleted).not.toHaveBeenCalled();
  });

  test("archives a private guide directly", async () => {
    const { view, api, onChanged } = setup();
    await fireEvent.click(view.getByRole("button", { name: "Archive guide" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(api.lifecycle).toHaveBeenCalledWith(guide.id, expect.objectContaining({ action: "archive" }));
  });

  test("archiving a public guide asks first", async () => {
    const { view, api } = setup({ publishedAt: "2026-01-01T00:00:00.000Z" });
    await fireEvent.click(view.getByRole("button", { name: "Archive guide" }));
    expect(api.lifecycle).not.toHaveBeenCalled();
    await fireEvent.click(view.getByRole("button", { name: "Archive and unpublish" }));
    await waitFor(() => expect(api.lifecycle).toHaveBeenCalledTimes(1));
  });

  test("an archived guide offers Unarchive", async () => {
    const { view, api } = setup({ archivedAt: "2026-01-01T00:00:00.000Z" });
    await fireEvent.click(view.getByRole("button", { name: "Unarchive guide" }));
    await waitFor(() => expect(api.lifecycle).toHaveBeenCalledWith(guide.id, expect.objectContaining({ action: "unarchive" })));
  });
});
