import { cleanup, fireEvent, render, waitFor } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { GuideLibraryWorkspace, purgeConfirmationMatches, trashDaysLeft } from "./GuideLibraryWorkspace";

const guide = {
  id: "11111111-1111-4111-8111-111111111111",
  title: "Algorithms",
  description: "Core patterns",
  structureRevision: "1",
  metadataRevision: "2",
  archivedAt: null,
  deletedAt: null,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-02T00:00:00.000Z",
  summary: {
    progress: { completedRequired: 1, totalRequired: 4, percent: 25 },
    resumeNodeId: "22222222-2222-4222-8222-222222222222",
    nextTitle: "Binary search",
    lastActivityAt: "2026-01-02T00:00:00.000Z",
  },
};

const routerMocks = vi.hoisted(() => ({
  navigate: vi.fn(),
}));
const [routeSearch, setRouteSearch] = createSignal("");

const apiMocks = vi.hoisted(() => ({
  list: vi.fn(),
  enrollment: vi.fn(),
  tree: vi.fn(),
  lifecycle: vi.fn(),
  remove: vi.fn(),
  purge: vi.fn(),
}));

vi.mock("@solidjs/router", () => ({
  useLocation: () => ({
    pathname: "/app/learning",
    get search() { return routeSearch(); },
    hash: "",
    state: {},
    query: {},
    key: "",
  }),
  useNavigate: () => routerMocks.navigate,
}));

function mockApi() {
  return {
    list: apiMocks.list,
    enrollment: apiMocks.enrollment,
    tree: apiMocks.tree,
    lifecycle: apiMocks.lifecycle,
    remove: apiMocks.remove,
    purge: apiMocks.purge,
  } as unknown as Parameters<typeof GuideLibraryWorkspace>[0]["api"];
}

afterEach(cleanup);

beforeAll(() => {
  // jsdom has no modal dialog support.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});

beforeEach(() => {
  setRouteSearch("");
  routerMocks.navigate.mockReset();
  apiMocks.list.mockReset().mockResolvedValue({
    items: [guide],
    meta: { page: 1, pageSize: 25, total: 1 },
  });
  apiMocks.enrollment.mockReset().mockResolvedValue({
    id: "e1",
    guideId: guide.id,
    resumeNodeId: "22222222-2222-4222-8222-222222222222",
    lastActivityAt: "2026-01-02T00:00:00.000Z",
  });
  apiMocks.tree.mockReset().mockResolvedValue({
    structureRevision: "1",
    nodes: [{ id: "22222222-2222-4222-8222-222222222222", parentId: null, title: "Binary search", required: true, completed: false }],
    progress: { completedRequired: 1, totalRequired: 4, percent: 25 },
  });
  apiMocks.lifecycle.mockReset().mockResolvedValue({ resourceId: guide.id, replayed: false });
  apiMocks.remove.mockReset().mockResolvedValue(undefined);
  apiMocks.purge.mockReset().mockResolvedValue(undefined);
});

describe("GuideLibraryWorkspace", () => {
  test("loads active guides and shows resume link", async () => {
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => {
      expect(view.getByRole("link", { name: "Continue" })).toBeInTheDocument();
    });
    expect(apiMocks.list).toHaveBeenCalledWith(
      expect.objectContaining({ status: "active" }),
      expect.any(AbortSignal),
    );
    expect(view.getByLabelText("Search guides")).toBeInTheDocument();
    expect(view.getByRole("progressbar", { name: "Required guide steps completed" })).toHaveAttribute("aria-valuenow", "25");
    expect(view.getByText("Binary search")).toBeInTheDocument();
    expect(apiMocks.enrollment).not.toHaveBeenCalled();
    expect(apiMocks.tree).not.toHaveBeenCalled();
    expect(view.getByRole("link", { name: "Continue" })).toHaveAttribute(
      "href", "/app/learning/11111111-1111-4111-8111-111111111111/study/22222222-2222-4222-8222-222222222222",
    );
  });

  test("archived tab requests archived status", async () => {
    setRouteSearch("?status=archived");
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    flush();
    await waitFor(() => expect(apiMocks.list).toHaveBeenCalled());
    expect(apiMocks.list.mock.calls.at(-1)?.[0]).toMatchObject({ status: "archived" });
    expect(view.getByRole("link", { name: "Archived" })).toHaveAttribute("aria-current", "page");
  });

  test("retains previous cards without allowing actions while a new tab loads", async () => {
    let finish: ((value: { items: typeof guide[]; meta: { page: number; pageSize: number; total: number } }) => void) | undefined;
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => expect(view.getByRole("link", { name: "Algorithms" })).toBeInTheDocument());
    apiMocks.list.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    setRouteSearch("?status=archived");
    flush();
    await waitFor(() => expect(apiMocks.list).toHaveBeenCalledTimes(2));
    expect(view.getByText(/Previous results are temporarily read-only/)).toBeInTheDocument();
    expect(view.getByText("Algorithms").closest("ul")).toHaveAttribute("inert");
    expect(view.container.querySelector("ul button")).toBeDisabled();
    const archivedGuide = { ...guide, id: "22222222-2222-4222-8222-222222222222", title: "Archived algorithms" };
    finish?.({ items: [archivedGuide], meta: { page: 1, pageSize: 25, total: 1 } });
    await waitFor(() => expect(view.getByRole("link", { name: "Archived algorithms" })).toBeInTheDocument());
    expect(view.queryByRole("link", { name: "Algorithms" })).not.toBeInTheDocument();
    expect(view.queryByText(/Previous results are temporarily read-only/)).not.toBeInTheDocument();
    expect(view.getByRole("button", { name: "Unarchive" })).toBeEnabled();
  });

  test("failed filter refresh keeps old cards labeled stale and provides retry", async () => {
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => expect(view.getByRole("link", { name: "Algorithms" })).toBeInTheDocument());
    apiMocks.list.mockRejectedValueOnce(new Error("Offline"));
    setRouteSearch("?status=archived");
    flush();
    await waitFor(() => expect(view.getByText(/Could not update guides: Offline/)).toBeInTheDocument());
    expect(view.getByText("Algorithms")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(view.container.querySelector("ul button")).toBeDisabled();
  });

  test("successful archive schedules exactly one list revalidation", async () => {
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => expect(view.getByRole("button", { name: "Archive" })).toBeInTheDocument());
    await fireEvent.click(view.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(apiMocks.lifecycle).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(apiMocks.list).toHaveBeenCalledTimes(2));
    await flush();
    expect(apiMocks.list).toHaveBeenCalledTimes(2);
  });

  test("failed archive keeps the current list without issuing another list request", async () => {
    apiMocks.lifecycle.mockRejectedValueOnce(new Error("Update rejected"));
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => expect(view.getByRole("button", { name: "Archive" })).toBeInTheDocument());
    await fireEvent.click(view.getByRole("button", { name: "Archive" }));
    await waitFor(() => expect(view.getByText("Update rejected")).toBeInTheDocument());
    expect(apiMocks.list).toHaveBeenCalledTimes(1);
    expect(view.getByRole("link", { name: "Algorithms" })).toBeInTheDocument();
  });

  test("archive calls lifecycle", async () => {
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => view.getByRole("button", { name: "Archive" }));
    await fireEvent.click(view.getByRole("button", { name: "Archive" }));
    await waitFor(() =>
      expect(apiMocks.lifecycle).toHaveBeenCalledWith(
        guide.id,
        expect.objectContaining({ action: "archive", expectedMetadataRevision: "2" }),
      ),
    );
  });

  test("delete asks for confirmation, then moves the guide to Trash", async () => {
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => view.getByRole("button", { name: "Delete" }));
    await fireEvent.click(view.getByRole("button", { name: "Delete" }));
    expect(apiMocks.remove).not.toHaveBeenCalled();
    expect(view.getByText("You can restore it from Trash for 30 days.")).toBeInTheDocument();
    await fireEvent.click(view.getByRole("button", { name: "Move to Trash" }));
    await waitFor(() =>
      expect(apiMocks.remove).toHaveBeenCalledWith(
        guide.id,
        expect.objectContaining({ expectedMetadataRevision: "2" }),
      ),
    );
    await waitFor(() => expect(apiMocks.list).toHaveBeenCalledTimes(2));
  });

  test("deleting a public guide warns that it is unpublished", async () => {
    apiMocks.list.mockResolvedValue({
      items: [{ ...guide, publishedAt: "2026-01-03T00:00:00.000Z" }],
      meta: { page: 1, pageSize: 25, total: 1 },
    });
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => view.getByRole("button", { name: "Delete" }));
    await fireEvent.click(view.getByRole("button", { name: "Delete" }));
    expect(view.getByRole("button", { name: "Unpublish and move to Trash" })).toBeInTheDocument();
  });

  test("archived guides can be deleted too", async () => {
    setRouteSearch("?status=archived");
    const view = render(() => (
      <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />
    ));
    await waitFor(() => view.getByRole("button", { name: "Unarchive" }));
    expect(view.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  describe("Trash", () => {
    const trashed = { ...guide, deletedAt: new Date(Date.now() - 2 * 86_400_000).toISOString() };

    beforeEach(() => {
      setRouteSearch("?status=deleted");
      apiMocks.list.mockResolvedValue({ items: [trashed], meta: { page: 1, pageSize: 25, total: 1 } });
    });

    function renderTrash() {
      return render(() => <GuideLibraryWorkspace api={mockApi()} authStatus={() => "authenticated"} />);
    }

    test("requests deleted guides and shows days left, without study links", async () => {
      const view = renderTrash();
      await waitFor(() => view.getByRole("button", { name: "Restore" }));
      expect(apiMocks.list.mock.calls.at(-1)?.[0]).toMatchObject({ status: "deleted" });
      expect(view.getByRole("link", { name: "Trash" })).toHaveAttribute("aria-current", "page");
      expect(view.getByText(/28 days left to restore/)).toBeInTheDocument();
      expect(view.queryByRole("link", { name: "Algorithms" })).toBeNull();
      expect(view.queryByRole("link", { name: "Continue" })).toBeNull();
    });

    test("empty Trash explains retention", async () => {
      apiMocks.list.mockResolvedValue({ items: [], meta: { page: 1, pageSize: 25, total: 0 } });
      const view = renderTrash();
      await waitFor(() => expect(view.getByText("Trash is empty.")).toBeInTheDocument());
    });

    test("restore calls lifecycle restore and refreshes", async () => {
      const view = renderTrash();
      await waitFor(() => view.getByRole("button", { name: "Restore" }));
      await fireEvent.click(view.getByRole("button", { name: "Restore" }));
      await waitFor(() =>
        expect(apiMocks.lifecycle).toHaveBeenCalledWith(
          guide.id,
          expect.objectContaining({ action: "restore", expectedMetadataRevision: "2" }),
        ),
      );
      await waitFor(() => expect(apiMocks.list).toHaveBeenCalledTimes(2));
    });

    test("permanent delete stays disabled until the exact title is typed", async () => {
      const view = renderTrash();
      await waitFor(() => view.getByRole("button", { name: "Delete permanently" }));
      await fireEvent.click(view.getByRole("button", { name: "Delete permanently" }));
      const dialog = view.getByRole("dialog");
      const confirm = Array.from(dialog.querySelectorAll("button")).find((b) => b.textContent === "Delete permanently")!;
      const input = view.getByLabelText(/to confirm/);
      expect(confirm).toBeDisabled();
      await fireEvent.input(input, { target: { value: "algorithms" } });
      expect(confirm).toBeDisabled();
      await fireEvent.click(confirm);
      expect(apiMocks.purge).not.toHaveBeenCalled();
      await fireEvent.input(input, { target: { value: "  Algorithms " } });
      expect(confirm).toBeEnabled();
      await fireEvent.click(confirm);
      await waitFor(() =>
        expect(apiMocks.purge).toHaveBeenCalledWith(
          guide.id,
          expect.objectContaining({ expectedMetadataRevision: "2" }),
        ),
      );
      expect(apiMocks.purge).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(apiMocks.list).toHaveBeenCalledTimes(2));
    });

    test("cancelling clears the typed confirmation", async () => {
      const view = renderTrash();
      await waitFor(() => view.getByRole("button", { name: "Delete permanently" }));
      await fireEvent.click(view.getByRole("button", { name: "Delete permanently" }));
      await fireEvent.input(view.getByLabelText(/to confirm/), { target: { value: "Algorithms" } });
      await fireEvent.click(view.getByRole("button", { name: "Cancel" }));
      await fireEvent.click(view.getByRole("button", { name: "Delete permanently" }));
      expect(view.getByLabelText(/to confirm/)).toHaveValue("");
    });

    test("a failed permanent delete shows the error and refreshes the list", async () => {
      apiMocks.purge.mockRejectedValueOnce(new Error("Guide metadata changed."));
      const view = renderTrash();
      await waitFor(() => view.getByRole("button", { name: "Delete permanently" }));
      await fireEvent.click(view.getByRole("button", { name: "Delete permanently" }));
      await fireEvent.input(view.getByLabelText(/to confirm/), { target: { value: "Algorithms" } });
      const dialog = view.getByRole("dialog");
      await fireEvent.click(Array.from(dialog.querySelectorAll("button")).find((b) => b.textContent === "Delete permanently")!);
      await waitFor(() => expect(view.getByText("Guide metadata changed.")).toBeInTheDocument());
      await waitFor(() => expect(apiMocks.list).toHaveBeenCalledTimes(2));
    });
  });
});

describe("trash helpers", () => {
  test("trashDaysLeft counts whole days and never goes negative", () => {
    const now = Date.parse("2026-03-31T00:00:00.000Z");
    expect(trashDaysLeft("2026-03-31T00:00:00.000Z", now)).toBe(30);
    expect(trashDaysLeft("2026-03-01T12:00:00.000Z", now)).toBe(1);
    expect(trashDaysLeft("2026-01-01T00:00:00.000Z", now)).toBe(0);
  });

  test("purgeConfirmationMatches is exact apart from outer spaces", () => {
    expect(purgeConfirmationMatches(" Algorithms ", "Algorithms")).toBe(true);
    expect(purgeConfirmationMatches("algorithms", "Algorithms")).toBe(false);
    expect(purgeConfirmationMatches("   ", "   ")).toBe(false);
  });
});
