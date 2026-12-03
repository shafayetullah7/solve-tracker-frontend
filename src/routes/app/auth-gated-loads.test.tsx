import { fireEvent, render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { beforeEach, describe, expect, test, vi } from "vitest";
import type { AuthStatus } from "../../lib/auth/context";

const mocks = vi.hoisted(() => ({
  topicsList: vi.fn(),
  topicCreate: vi.fn(),
  progressSummaries: vi.fn(),
  getProfile: vi.fn(),
  auth: undefined as unknown,
}));

vi.mock("@solidjs/meta", () => ({ Title: () => null }));
vi.mock("@solidjs/router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@solidjs/router")>()),
  useNavigate: () => vi.fn(),
  useLocation: () => ({
    pathname: "/app/profile",
    search: "",
    hash: "",
    state: {},
    query: {},
    key: "",
  }),
}));
vi.mock("../../lib/auth/context", () => ({ useAuth: () => mocks.auth }));
vi.mock("../../lib/api/modules/topics.api", () => ({
  createTopicsApi: () => ({ list: mocks.topicsList, create: mocks.topicCreate }),
}));
vi.mock("../../lib/api/modules/progress.api", () => ({
  createProgressApi: () => ({ getSummaries: mocks.progressSummaries }),
}));
vi.mock("../../lib/api/modules/profile.api", () => ({
  createProfileApi: () => ({ getProfile: mocks.getProfile }),
}));

import ProfilePage from "./profile";
import TopicsIndex from "./topics/index";

const user = { id: "u1", name: "Ada", email: "ada@example.test", handle: "ada_writer" };

function fakeAuth(initial: AuthStatus) {
  const [status, setStatus] = createSignal<AuthStatus>(initial);
  mocks.auth = {
    status,
    user: () => (status() === "authenticated" ? user : undefined),
    account: () => undefined,
    productClient: {},
    authApi: {
      changePassword: vi.fn(),
      setPassword: vi.fn(),
      unlinkGoogle: vi.fn(),
    },
    establishSession: vi.fn(),
    reloadSession: vi.fn(),
    logout: vi.fn(),
    retryLogout: vi.fn(),
    revocationUnconfirmed: () => false,
  };
  return setStatus;
}

beforeEach(() => {
  mocks.topicsList.mockReset().mockResolvedValue({ items: [], meta: { total: 0 } });
  mocks.topicCreate.mockReset().mockResolvedValue({ resourceId: "topic-new", replayed: false });
  mocks.progressSummaries.mockReset().mockResolvedValue({ topics: [] });
  mocks.getProfile.mockReset().mockResolvedValue({
    name: "Ada",
    bio: "",
    work: [],
    education: [],
    avatarUrl: undefined,
  });
});

describe("auth-gated page loads", () => {
  test("topics waits for checking → authenticated, then loads once", async () => {
    const setStatus = fakeAuth("checking");
    render(() => <TopicsIndex />);
    flush();
    expect(mocks.topicsList).not.toHaveBeenCalled();

    setStatus("authenticated");
    flush();
    await vi.waitFor(() => expect(mocks.topicsList).toHaveBeenCalledTimes(1));
    expect(mocks.progressSummaries).toHaveBeenCalledTimes(1);
  });

  test("topics ignores an in-flight list response after authentication is lost", async () => {
    let finish: ((value: { items: { id: string; name: string }[]; meta: { total: number } }) => void) | undefined;
    mocks.topicsList.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const setStatus = fakeAuth("authenticated");
    const view = render(() => <TopicsIndex />);
    await vi.waitFor(() => expect(mocks.topicsList).toHaveBeenCalledTimes(1));

    setStatus("checking");
    flush();
    finish?.({ items: [{ id: "topic-old", name: "Private stale topic" }], meta: { total: 1 } });
    await Promise.resolve();
    flush();

    expect(view.queryByText("Private stale topic")).not.toBeInTheDocument();
  });

  test("topic creation retains the existing rows until targeted revalidation completes", async () => {
    const oldTopic = { id: "11111111-1111-4111-8111-111111111111", name: "Arrays", isPublic: false, description: "", createdAt: "2026-01-01", updatedAt: "2026-01-01" };
    mocks.topicsList.mockResolvedValueOnce({ items: [oldTopic], meta: { total: 1 } });
    fakeAuth("authenticated");
    const view = render(() => <TopicsIndex />);
    await vi.waitFor(() => expect(view.getByText("Arrays")).toBeInTheDocument());

    let finish: ((value: { items: typeof oldTopic[]; meta: { total: number } }) => void) | undefined;
    mocks.topicsList.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const input = view.container.querySelector("#topic-create-name") as HTMLInputElement;
    fireEvent.input(input, { target: { value: "Trees" } });
    await vi.waitFor(() => expect(input).toHaveValue("Trees"));
    fireEvent.click(view.getByRole("button", { name: "Create topic" }));
    await vi.waitFor(() => expect(mocks.topicCreate).toHaveBeenCalledWith({ name: "Trees" }));
    await vi.waitFor(() => expect(mocks.topicsList).toHaveBeenCalledTimes(2));
    expect(view.getByText("Arrays")).toBeInTheDocument();
    expect(view.getByText(/Updating topics/)).toBeInTheDocument();

    finish?.({ items: [oldTopic, { ...oldTopic, id: "22222222-2222-4222-8222-222222222222", name: "Trees" }], meta: { total: 2 } });
    await vi.waitFor(() => expect(view.getByText("Trees")).toBeInTheDocument());
    expect(view.queryByText(/Updating topics/)).not.toBeInTheDocument();
    expect(mocks.progressSummaries).toHaveBeenCalledTimes(2);
  });

  test("topics loads immediately when the seed is already authenticated", async () => {
    fakeAuth("authenticated");
    render(() => <TopicsIndex />);
    await vi.waitFor(() => expect(mocks.topicsList).toHaveBeenCalledTimes(1));
  });

  test("profile waits for checking → authenticated, then loads", async () => {
    const setStatus = fakeAuth("checking");
    render(() => <ProfilePage />);
    flush();
    expect(mocks.getProfile).not.toHaveBeenCalled();

    setStatus("authenticated");
    flush();
    await vi.waitFor(() => expect(mocks.getProfile).toHaveBeenCalledTimes(1));
  });
});
