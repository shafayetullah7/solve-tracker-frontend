import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { createSignal, flush, onCleanup, type ParentProps } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { GuideResponse, NodeResponse, TreeResponse } from "../../../../../lib/api/modules/learning-guides.api";

const mock = vi.hoisted(() => ({
  params: undefined as unknown as { readonly guideId: string; readonly nodeId: string },
  auth: undefined as unknown,
  get: vi.fn(), tree: vi.fn(), nodeContent: vi.fn(), recoverable: vi.fn(),
  mount: vi.fn(), unmount: vi.fn(), editorMount: vi.fn(),
}));

vi.mock("@solidjs/meta", () => ({ Title: () => null, Meta: () => null }));
vi.mock("@solidjs/router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@solidjs/router")>()),
  useParams: () => mock.params,
  useNavigate: () => vi.fn(),
}));
vi.mock("../../../../../lib/auth/context", () => ({ useAuth: () => mock.auth }));
vi.mock("../../../../../lib/api/modules/media.api", () => ({ createMediaApi: () => ({ uploadImage: vi.fn() }) }));
vi.mock("../../../../../lib/api/modules/learning-guides.api", () => ({
  createLearningGuidesApi: () => ({
    get: mock.get, tree: mock.tree, nodeContent: mock.nodeContent, recoverable: mock.recoverable,
  }),
}));
vi.mock("../../../../../components/learning/LearningFeatureGate", () => ({
  LearningFeatureGate: (props: ParentProps) => <>{props.children}</>,
}));
vi.mock("../../../../../components/learning/outline/GuideOutline", () => ({
  GuideOutline: (props: { currentNodeId: string }) => {
    const [expanded, setExpanded] = createSignal(false);
    mock.mount();
    onCleanup(() => mock.unmount());
    return <div data-testid="editor-outline" data-selected={props.currentNodeId}>
      <button onClick={() => setExpanded((v) => !v)}>Toggle outline</button>
      <span data-testid="outline-open">{expanded() ? "yes" : "no"}</span>
    </div>;
  },
}));
vi.mock("../../../../../components/learning/editor/NodeContentEditor", () => ({
  NodeContentEditor: (props: { nodeId: string }) => {
    mock.editorMount();
    return <div data-testid="node-editor">{props.nodeId}</div>;
  },
}));
vi.mock("../../../../../components/learning/structure/GuideStructureWorkspace", () => ({
  GuideStructureWorkspace: () => <div data-testid="structure-inspector" />,
}));

import EditorPage from "./[nodeId]";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const firstId = "11111111-1111-4111-8111-111111111111";
const nextId = "22222222-2222-4222-8222-222222222222";
const guide: GuideResponse = {
  id: guideId, title: "Guide", description: "", structureRevision: "1", metadataRevision: "1",
  publishedAt: null, archivedAt: null, deletedAt: null, createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
};
const nodes: NodeResponse[] = [firstId, nextId].map((id, position) => ({
  id, parentId: null, title: id, position, completed: false, required: true,
  draft: false, completionMode: "manual", contentRevision: "1", requirementRevision: "1",
}));
const tree: TreeResponse = { structureRevision: "1", nodes, progress: { completedRequired: 0, totalRequired: 2, percent: 0 } };

beforeEach(() => {
  for (const fn of [mock.get, mock.tree, mock.nodeContent, mock.recoverable, mock.mount, mock.unmount, mock.editorMount]) fn.mockReset();
  mock.auth = { status: () => "authenticated", productClient: {} };
  mock.get.mockResolvedValue(guide);
  mock.tree.mockResolvedValue(tree);
  mock.recoverable.mockResolvedValue({ items: [] });
  mock.nodeContent.mockImplementation(async (_guideId: string, nodeId: string) => ({ contentRevision: "1", blocks: [{ type: "text", payload: { body: nodeId } }] }));
});
afterEach(cleanup);

describe("persistent content author navigation", () => {
  test("preserves outline state and refetches only selected content", async () => {
    const [nodeId, setNodeId] = createSignal(firstId);
    mock.params = { get guideId() { return guideId; }, get nodeId() { return nodeId(); } };
    render(() => <EditorPage />);
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(firstId));
    const outline = screen.getByTestId("editor-outline");
    fireEvent.click(screen.getByRole("button", { name: "Toggle outline" }));
    setNodeId(nextId);
    flush();
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(nextId));
    expect(screen.getByTestId("editor-outline")).toBe(outline);
    expect(screen.getByTestId("outline-open")).toHaveTextContent("yes");
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(mock.tree).toHaveBeenCalledTimes(1);
    expect(mock.recoverable).toHaveBeenCalledTimes(1);
    expect(mock.nodeContent).toHaveBeenCalledTimes(2);
    expect(mock.mount).toHaveBeenCalledTimes(1);
    expect(mock.unmount).not.toHaveBeenCalled();
    expect(mock.editorMount).toHaveBeenCalledTimes(2);
  });

  test("preserves author outline scroll while changing the active editor", async () => {
    const [nodeId, setNodeId] = createSignal(firstId);
    mock.params = { get guideId() { return guideId; }, get nodeId() { return nodeId(); } };
    const view = render(() => <EditorPage />);
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(firstId));
    const scrollPane = view.container.querySelector(".author-outline-scroll") as HTMLElement;
    expect(scrollPane).not.toBeNull();
    scrollPane.scrollTop = 186;
    setNodeId(nextId);
    flush();
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(nextId));
    expect(view.container.querySelector(".author-outline-scroll")).toBe(scrollPane);
    expect(scrollPane.scrollTop).toBe(186);
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(mock.tree).toHaveBeenCalledTimes(1);
  });

  test("ignores late content responses from a previously selected node", async () => {
    let finishOld: ((value: { contentRevision: string; blocks: unknown[] }) => void) | undefined;
    mock.nodeContent.mockImplementation((_guideId: string, nodeId: string) =>
      nodeId === firstId ? new Promise((resolve) => { finishOld = resolve; })
        : Promise.resolve({ contentRevision: "1", blocks: [] }),
    );
    const [nodeId, setNodeId] = createSignal(firstId);
    mock.params = { get guideId() { return guideId; }, get nodeId() { return nodeId(); } };
    render(() => <EditorPage />);
    await waitFor(() => expect(mock.nodeContent).toHaveBeenCalledTimes(1));
    setNodeId(nextId);
    flush();
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(nextId));
    finishOld?.({ contentRevision: "1", blocks: [] });
    await Promise.resolve();
    flush();
    expect(screen.getByTestId("node-editor")).toHaveTextContent(nextId);
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(mock.tree).toHaveBeenCalledTimes(1);
  });

  test("keeps the outline visible after a node content error", async () => {
    mock.nodeContent.mockRejectedValueOnce(new Error("Step temporarily unavailable"));
    mock.params = { guideId, nodeId: firstId };
    render(() => <EditorPage />);
    await waitFor(() => expect(screen.getByRole("button", { name: "Retry step content" })).toBeInTheDocument());
    expect(screen.getByTestId("editor-outline")).toBeInTheDocument();
    expect(screen.queryByTestId("node-editor")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry step content" }));
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(firstId));
    expect(mock.get).toHaveBeenCalledTimes(1);
    expect(mock.tree).toHaveBeenCalledTimes(1);
  });

  test("does not expose previous content while the next editor loads", async () => {
    let finish: ((value: { contentRevision: string; blocks: unknown[] }) => void) | undefined;
    mock.nodeContent.mockImplementation((_guideId: string, nodeId: string) =>
      nodeId === nextId ? new Promise((resolve) => { finish = resolve; })
        : Promise.resolve({ contentRevision: "1", blocks: [] }),
    );
    const [nodeId, setNodeId] = createSignal(firstId);
    mock.params = { get guideId() { return guideId; }, get nodeId() { return nodeId(); } };
    render(() => <EditorPage />);
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(firstId));
    const outline = screen.getByTestId("editor-outline");
    setNodeId(nextId);
    flush();
    expect(screen.getByTestId("editor-outline")).toBe(outline);
    expect(screen.queryByTestId("node-editor")).not.toBeInTheDocument();
    finish?.({ contentRevision: "1", blocks: [] });
    await waitFor(() => expect(screen.getByTestId("node-editor")).toHaveTextContent(nextId));
  });
});
