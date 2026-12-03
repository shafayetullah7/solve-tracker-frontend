import { cleanup, render, waitFor } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  auth: { status: (): string => "authenticated", productClient: {} },
  list: vi.fn(),
  setStatus: vi.fn(),
  topics: vi.fn(),
  summaries: vi.fn(),
  navigate: vi.fn(),
}));

const [search, setSearch] = createSignal("");
const [authState, setAuthState] = createSignal("authenticated");

vi.mock("@solidjs/meta", () => ({ Title: () => null }));
vi.mock("@solidjs/router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@solidjs/router")>()),
  useLocation: () => ({
    pathname: "/app/problems",
    get search() { return search(); },
    hash: "", state: {}, query: {}, key: "",
  }),
  useNavigate: () => mocks.navigate,
}));
vi.mock("../../../lib/auth/context", () => ({ useAuth: () => mocks.auth }));
vi.mock("../../../lib/api/modules/problems.api", () => ({
  createProblemsApi: () => ({ list: mocks.list, setStatus: mocks.setStatus }),
}));
vi.mock("../../../lib/api/modules/progress.api", () => ({
  createProgressApi: () => ({ getSummaries: mocks.summaries }),
}));
vi.mock("../../../lib/api/modules/topics.api", () => ({
  createTopicsApi: () => ({ list: mocks.topics }),
}));
vi.mock("../../../components/app/WorkspacePageHeader", () => ({
  WorkspacePageHeader: (props: { title: string; metadata?: unknown }) => <><h1>{props.title}</h1>{props.metadata as string}</>,
}));
vi.mock("../../../components/problems/LibraryProgressStrip", () => ({
  LibraryProgressStrip: (props: { overall: () => unknown }) => <span data-testid="overall-progress">{JSON.stringify(props.overall())}</span>,
}));
vi.mock("../../../components/problems/ProblemBrowseFiltersSection", () => ({
  ProblemBrowseFiltersSection: () => <div>Filters</div>,
}));
vi.mock("../../../components/problems/ProblemLibraryRow", () => ({
  ProblemLibraryRow: (props: { problem: { title: string }; actionsDisabled: boolean; onToggleCompletion: () => void }) => (
    <li><span>{props.problem.title}</span><button disabled={props.actionsDisabled} onClick={() => props.onToggleCompletion()}>Row action</button></li>
  ),
}));
vi.mock("../../../components/discover/DiscoverIdeasPanel", () => ({
  DiscoverIdeasPanel: () => null,
}));
vi.mock("../../../lib/discover/flag", () => ({ isDiscoverFullEnabled: () => false }));

import ProblemsIndex from "./index";

const problem = (id: string, title: string) => ({
  id, title, status: "unsolved", topics: [], platformSlug: "leetcode",
});
const result = (title: string) => ({
  items: [problem("11111111-1111-4111-8111-111111111111", title)],
  meta: { page: 1, pageSize: 25, total: 1 },
});

beforeEach(() => {
  setSearch("");
  setAuthState("authenticated");
  mocks.auth.status = authState;
  mocks.navigate.mockReset();
  mocks.list.mockReset().mockResolvedValue(result("Original problem"));
  mocks.setStatus.mockReset().mockImplementation(async (id: string, status: string) => ({ ...problem(id, "Original problem"), status }));
  mocks.topics.mockReset().mockResolvedValue({ items: [], meta: { page: 1, pageSize: 100, total: 0 } });
  mocks.summaries.mockReset().mockResolvedValue({ overall: undefined });
});
afterEach(cleanup);

describe("problem browse transition retention", () => {
  test("retains previous read-only rows until the next filter response arrives", async () => {
    const view = render(() => <ProblemsIndex />);
    await waitFor(() => expect(view.getByText("Original problem")).toBeInTheDocument());
    let finish: ((value: ReturnType<typeof result>) => void) | undefined;
    mocks.list.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    setSearch("?status=solved");
    flush();
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
    expect(view.getByText("Original problem")).toBeInTheDocument();
    expect(view.getByText(/previous filter and is temporarily read-only/)).toBeInTheDocument();
    expect(view.container.querySelector("ul button")).toBeDisabled();
    expect(view.getByText("Original problem").closest("ul")).toHaveAttribute("inert");

    finish?.(result("Updated problem"));
    await waitFor(() => expect(view.getByText("Updated problem")).toBeInTheDocument());
    expect(view.queryByText("Original problem")).not.toBeInTheDocument();
    expect(view.getByRole("button", { name: "Row action" })).toBeEnabled();
  });

  test("keeps stale results explicitly labeled and locked after a failed refresh", async () => {
    const view = render(() => <ProblemsIndex />);
    await waitFor(() => expect(view.getByText("Original problem")).toBeInTheDocument());
    mocks.list.mockRejectedValueOnce(new Error("Unavailable"));
    setSearch("?status=solved");
    flush();
    await waitFor(() => expect(view.getByText(/Could not update results/)).toBeInTheDocument());
    expect(view.getByText("Original problem")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Row action" })).toBeDisabled();
    expect(view.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });

  test("completion success revalidates the list and progress once each", async () => {
    const view = render(() => <ProblemsIndex />);
    await waitFor(() => expect(view.getByRole("button", { name: "Row action" })).toBeEnabled());
    await waitFor(() => expect(mocks.summaries).toHaveBeenCalledTimes(1));
    await view.getByRole("button", { name: "Row action" }).click();
    await waitFor(() => expect(mocks.setStatus).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mocks.summaries).toHaveBeenCalledTimes(2));
    expect(mocks.list).toHaveBeenCalledTimes(2);
    expect(mocks.summaries).toHaveBeenCalledTimes(2);
  });

  test("ignores a late progress response after authentication is lost", async () => {
    let finish: ((value: { overall: { solved: number } }) => void) | undefined;
    mocks.summaries.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const view = render(() => <ProblemsIndex />);
    await waitFor(() => expect(mocks.summaries).toHaveBeenCalledTimes(1));
    setAuthState("anonymous");
    flush();
    finish?.({ overall: { solved: 123 } });
    await Promise.resolve();
    flush();
    expect(view.getByTestId("overall-progress")).not.toHaveTextContent("123");
  });

  test("failed completion does not invalidate any read", async () => {
    mocks.setStatus.mockRejectedValueOnce(new Error("Failed"));
    const view = render(() => <ProblemsIndex />);
    await waitFor(() => expect(view.getByRole("button", { name: "Row action" })).toBeEnabled());
    await waitFor(() => expect(mocks.summaries).toHaveBeenCalledTimes(1));
    await view.getByRole("button", { name: "Row action" }).click();
    await waitFor(() => expect(mocks.setStatus).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(view.getByRole("button", { name: "Row action" })).toBeEnabled());
    expect(mocks.list).toHaveBeenCalledTimes(1);
    expect(mocks.summaries).toHaveBeenCalledTimes(1);
  });

  test("shows initial loading and error normally when there is no previous snapshot", async () => {
    mocks.list.mockRejectedValueOnce(new Error("Unavailable"));
    const view = render(() => <ProblemsIndex />);
    await waitFor(() => expect(view.getByText("Could not load problems")).toBeInTheDocument());
    expect(view.queryByText("Original problem")).not.toBeInTheDocument();
    expect(view.queryByText(/previous filter/)).not.toBeInTheDocument();
  });
});
