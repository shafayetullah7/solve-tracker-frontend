import { cleanup, render, waitFor } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const mock = vi.hoisted(() => ({ listPeople: vi.fn(), setParams: vi.fn(), auth: undefined as unknown }));
const [rail, setRail] = createSignal("peers");
const [authStatus, setAuthStatus] = createSignal("authenticated");

vi.mock("@solidjs/router", () => ({
  useSearchParams: () => [{ get rail() { return rail(); } }, mock.setParams],
}));
vi.mock("../../../lib/auth/context", () => ({ useAuth: () => mock.auth }));
vi.mock("../../../lib/api/modules/discover.api", () => ({
  createDiscoverApi: () => ({ listPeople: mock.listPeople }),
}));
vi.mock("../../../components/discover/DiscoverPersonRow", () => ({
  DiscoverPersonRow: (props: { person: { name: string } }) => <a href="#person">{props.person.name}</a>,
}));

import DiscoverPeoplePage from "./people";

const data = (name: string) => ({ items: [{ name, handle: name.toLowerCase() }] });

beforeEach(() => {
  setRail("peers");
  setAuthStatus("authenticated");
  mock.auth = { status: authStatus, productClient: {} };
  mock.listPeople.mockReset().mockResolvedValue(data("Original"));
  mock.setParams.mockReset();
});
afterEach(cleanup);

describe("Discover people transitions", () => {
  test("keeps earlier results visible but inert until the new filter resolves", async () => {
    const view = render(() => <DiscoverPeoplePage />);
    await waitFor(() => expect(view.getByText("Original")).toBeInTheDocument());
    let finish: ((value: ReturnType<typeof data>) => void) | undefined;
    mock.listPeople.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    setRail("ahead");
    flush();
    await waitFor(() => expect(mock.listPeople).toHaveBeenCalledTimes(2));
    expect(view.getByText("Original")).toBeInTheDocument();
    expect(view.getByText(/Previous results are temporarily read-only/)).toBeInTheDocument();
    expect(view.getByText("Original").parentElement).toHaveAttribute("inert");
    finish?.(data("Updated"));
    await waitFor(() => expect(view.getByText("Updated")).toBeInTheDocument());
    expect(view.queryByText("Original")).not.toBeInTheDocument();
  });

  test("late responses cannot replace a newer selection", async () => {
    let finishOld: ((value: ReturnType<typeof data>) => void) | undefined;
    mock.listPeople.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }));
    const view = render(() => <DiscoverPeoplePage />);
    await waitFor(() => expect(mock.listPeople).toHaveBeenCalledTimes(1));
    setRail("ahead");
    flush();
    await waitFor(() => expect(view.getByText("Original")).toBeInTheDocument());
    finishOld?.(data("Outdated"));
    await Promise.resolve();
    flush();
    expect(view.queryByText("Outdated")).not.toBeInTheDocument();
  });

  test("failed filters retain previous people and can be retried", async () => {
    const view = render(() => <DiscoverPeoplePage />);
    await waitFor(() => expect(view.getByText("Original")).toBeInTheDocument());
    mock.listPeople.mockRejectedValueOnce(new Error("Offline"));
    setRail("ahead");
    flush();
    await waitFor(() => expect(view.getByText(/Could not update people: Offline/)).toBeInTheDocument());
    expect(view.getByText("Original").parentElement).toHaveAttribute("inert");
    mock.listPeople.mockResolvedValueOnce(data("Recovered"));
    const retry = view.getByRole("button", { name: "Retry" });
    retry.click();
    await waitFor(() => expect(view.getByText("Recovered")).toBeInTheDocument());
  });

  test("removes private results after authentication is lost", async () => {
    const view = render(() => <DiscoverPeoplePage />);
    await waitFor(() => expect(view.getByText("Original")).toBeInTheDocument());
    setAuthStatus("anonymous");
    flush();
    expect(view.queryByText("Original")).not.toBeInTheDocument();
  });
});
