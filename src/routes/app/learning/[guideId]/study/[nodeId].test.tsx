import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal, flush, onCleanup, type ParentProps } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { GuideResponse, NodeResponse, TreeResponse } from "../../../../../lib/api/modules/learning-guides.api";

const mock = vi.hoisted(() => ({
  params: undefined as unknown as { readonly guideId: string; readonly nodeId: string },
  auth: undefined as unknown,
  get: vi.fn(),
  tree: vi.fn(),
  nodeContent: vi.fn(),
  resume: vi.fn(),
  complete: vi.fn(),
  mount: vi.fn(),
  unmount: vi.fn(),
}));

vi.mock("@solidjs/meta", () => ({ Title: () => null, Meta: () => null }));
vi.mock("@solidjs/router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@solidjs/router")>()),
  useParams: () => mock.params,
  useBeforeLeave: () => undefined,
}));
vi.mock("../../../../../lib/auth/context", () => ({ useAuth: () => mock.auth }));
vi.mock("../../../../../lib/api/modules/learning-guides.api", () => ({
  createLearningGuidesApi: () => ({
    get: mock.get, tree: mock.tree, nodeContent: mock.nodeContent,
    resume: mock.resume, setNodeCompletion: mock.complete,
  }),
}));
vi.mock("../../../../../components/learning/LearningFeatureGate", () => ({
  LearningFeatureGate: (props: ParentProps) => <>{props.children}</>,
}));
vi.mock("../../../../../components/learning/study/StudyShell", () => ({
  StudyShell: (props: { node: NodeResponse; nodes: readonly NodeResponse[]; blocks: readonly unknown[]; contentLoading: boolean; onToggleComplete: () => void }) => {
    const [expanded, setExpanded] = createSignal(false);
    mock.mount();
    onCleanup(() => mock.unmount());
    return (
      <section data-testid="study-shell" data-node={props.node.id}>
        <button onClick={() => setExpanded((value) => !value)}>Toggle curriculum</button>
        <span data-testid="expanded">{expanded() ? "expanded" : "collapsed"}</span>
        <span data-testid="step-content">{props.contentLoading ? "loading" : JSON.stringify(props.blocks)}</span>
        <button onClick={() => props.onToggleComplete()}>Mark complete</button>
      </section>
    );
  },
}));

import StudyPage from "./[nodeId]";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const firstId = "11111111-1111-4111-8111-111111111111";
const secondId = "22222222-2222-4222-8222-222222222222";
const nodes: NodeResponse[] = [firstId, secondId].map((id, i) => ({
  id, title: `Step ${i + 1}`, parentId: null, position: i,
  required: true, completed: false, draft: false, completionMode: "manual",
  contentRevision: "1", requirementRevision: "1",
}));
const guide: GuideResponse = {
  id: guideId, title: "Guide", description: "", structureRevision: "1",
  metadataRevision: "1", publishedAt: null, archivedAt: null, deletedAt: null,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
};
const tree: TreeResponse = {
  structureRevision: "1", nodes,
  progress: { totalRequired: 2, completedRequired: 0, percent: 0 },
};

beforeEach(() => {
  for (const fn of [mock.get, mock.tree, mock.nodeContent, mock.resume, mock.complete, mock.mount, mock.unmount]) fn.mockReset();
  mock.auth = { status: () => "authenticated", productClient: {} };
  mock.get.mockResolvedValue(guide);
  mock.tree.mockResolvedValue(tree);
  mock.nodeContent.mockImplementation(async (_guideId: string, nodeId: string) => ({ contentRevision: "1", blocks: [{ type: "text", payload: { body: nodeId } }] }));
  mock.resume.mockResolvedValue({ resourceId: guideId, replayed: false });
  mock.complete.mockResolvedValue({ resourceId: guideId, replayed: false });
});
afterEach(cleanup);

describe("persistent study route", () => {
  test("keeps the study shell and its local state across node navigation", async () => {
    const [nodeId, setNodeId] = createSignal(firstId);
    mock.params = { get guideId() { return guideId; }, get nodeId() { return nodeId(); } };
    render(() => <StudyPage />);
    await waitFor(() => expect(screen.getByTestId("study-shell")).toHaveAttribute("data-node", firstId));
    await waitFor(() => expect(screen.getByTestId("step-content")).toHaveTextContent(firstId));
    fireEvent.click(screen.getByRole("button", { name: "Toggle curriculum" }));
    const shell = screen.getByTestId("study-shell");

    setNodeId(secondId);
    flush();
    await waitFor(() => expect(shell).toHaveAttribute("data-node", secondId));
    await waitFor(() => expect(screen.getByTestId("step-content")).toHaveTextContent(secondId));
    expect(screen.getByTestId("study-shell")).toBe(shell);
    expect(screen.getByTestId("expanded")).toHaveTextContent("expanded");
    expect(mock.mount).toHaveBeenCalledTimes(1);
    expect(mock.unmount).not.toHaveBeenCalled();
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(mock.tree).toHaveBeenCalledTimes(1);
    expect(mock.nodeContent).toHaveBeenCalledTimes(2);
  });

  test("does not display the previous step's blocks while the next step is loading", async () => {
    let resolveNext: ((value: { contentRevision: string; blocks: unknown[] }) => void) | undefined;
    mock.nodeContent.mockImplementation((_id: string, id: string) =>
      id === secondId
        ? new Promise((resolve) => { resolveNext = resolve; })
        : Promise.resolve({ contentRevision: "1", blocks: [{ type: "text", payload: { body: firstId } }] }),
    );
    const [nodeId, setNodeId] = createSignal(firstId);
    mock.params = { get guideId() { return guideId; }, get nodeId() { return nodeId(); } };
    render(() => <StudyPage />);
    await waitFor(() => expect(screen.getByTestId("step-content")).toHaveTextContent(firstId));
    const shell = screen.getByTestId("study-shell");

    setNodeId(secondId);
    flush();
    expect(screen.getByTestId("study-shell")).toBe(shell);
    expect(screen.getByTestId("step-content")).toHaveTextContent("loading");
    expect(screen.getByTestId("step-content")).not.toHaveTextContent(firstId);

    resolveNext?.({ contentRevision: "1", blocks: [{ type: "text", payload: { body: secondId } }] });
    await waitFor(() => expect(screen.getByTestId("step-content")).toHaveTextContent(secondId));
  });

  test("focus revalidates tree and current content without refetching guide metadata", async () => {
    mock.params = { guideId, nodeId: firstId };
    render(() => <StudyPage />);
    await waitFor(() => expect(screen.getByTestId("step-content")).toHaveTextContent(firstId));
    await waitFor(() => expect(mock.resume).toHaveBeenCalledTimes(1));
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(mock.tree).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(mock.nodeContent).toHaveBeenCalledTimes(2));
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(mock.mount).toHaveBeenCalledTimes(1);
    expect(mock.unmount).not.toHaveBeenCalled();
  });

  test("completion revalidates tree progress without refetching guide metadata or remounting", async () => {
    mock.params = { guideId, nodeId: firstId };
    render(() => <StudyPage />);
    await waitFor(() => expect(screen.getByTestId("study-shell")).toBeInTheDocument());
    await waitFor(() => expect(screen.getByTestId("step-content")).toHaveTextContent(firstId));
    fireEvent.click(screen.getByRole("button", { name: "Mark complete" }));
    await waitFor(() => expect(mock.tree).toHaveBeenCalledTimes(2));
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(mock.nodeContent).toHaveBeenCalledTimes(1);
    expect(mock.mount).toHaveBeenCalledTimes(1);
    expect(mock.unmount).not.toHaveBeenCalled();
  });

  test("ignores stale content after navigating to a newer step", async () => {
    let resolveOld: ((value: {contentRevision: string; blocks: unknown[]}) => void) | undefined;
    mock.nodeContent.mockImplementation((_id: string, id: string) => {
      if (id === firstId) return new Promise((resolve) => { resolveOld = resolve; });
      return Promise.resolve({ contentRevision: "1", blocks: [{ type: "text", payload: { body: secondId } }] });
    });
    const [nodeId, setNodeId] = createSignal(firstId);
    mock.params = { get guideId() { return guideId; }, get nodeId() { return nodeId(); } };
    render(() => <StudyPage />);
    await waitFor(() => expect(mock.nodeContent).toHaveBeenCalledTimes(1));
    setNodeId(secondId);
    flush();
    await waitFor(() => expect(screen.getByTestId("step-content")).toHaveTextContent(secondId));
    resolveOld?.({ contentRevision: "1", blocks: [{ type: "text", payload: { body: firstId } }] });
    await Promise.resolve();
    flush();
    expect(screen.getByTestId("step-content")).toHaveTextContent(secondId);
  });
});
