import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { NodeResponse, TreeResponse } from "../../../lib/api/modules/learning-guides.api";
import { GuideStructureWorkspace, type StructureApi } from "./GuideStructureWorkspace";

const ids = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
] as const;
const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const nodes: NodeResponse[] = ids.map((id, position) => ({
  id, parentId: null, position, title: position === 0 ? "First step" : "Second step",
  required: true, draft: false, completionMode: "structural", contentRevision: "1",
  requirementRevision: "1", completed: false,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setup() {
  const [selected, setSelected] = createSignal<string>(ids[0]);
  const onSelect = vi.fn((id: string) => setSelected(id));
  const onReload = vi.fn().mockResolvedValue(undefined);
  const patchNode = vi.fn().mockResolvedValue({});
  const api: StructureApi = {
    patchNode,
    moveNode: vi.fn().mockResolvedValue({}),
    createNode: vi.fn().mockResolvedValue({}),
    deleteNode: vi.fn().mockResolvedValue({}),
    restoreNode: vi.fn().mockResolvedValue({}),
  };
  const tree: TreeResponse = {
    structureRevision: "1", nodes,
    progress: { completedRequired: 0, totalRequired: 0, percent: null },
  };
  render(() => <GuideStructureWorkspace
    guideId={guideId} guideTitle="My guide" tree={tree} selectedId={selected()}
    onSelect={onSelect} recoverable={[]} pending={false}
    onClearError={() => {}} onError={() => {}}
    onReload={onReload} api={api}
  />);
  return { onSelect, patchNode, selected };
}

describe("GuideStructureWorkspace unsaved title protection", () => {
  test("canceling discard keeps the edited title and selected step", async () => {
    const { onSelect, selected } = setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    await flush();
    fireEvent.input(screen.getByLabelText("Step title"), { target: { value: "Unsaved title" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: /Second step/ }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(onSelect).not.toHaveBeenCalled();
    expect(selected()).toBe(ids[0]);
    expect(screen.getByLabelText("Step title")).toHaveValue("Unsaved title");
  });

  test("confirming discard switches steps and displays the selected server title", async () => {
    const { onSelect, selected } = setup();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    await flush();
    fireEvent.input(screen.getByLabelText("Step title"), { target: { value: "Unsaved title" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: /Second step/ }));
    expect(confirm).toHaveBeenCalledOnce();
    expect(onSelect).toHaveBeenCalledWith(ids[1]);
    await flush();
    expect(selected()).toBe(ids[1]);
    expect(screen.getByLabelText("Step title")).toHaveValue("Second step");
  });

  test("switching without title changes requires no confirmation", () => {
    const { onSelect } = setup();
    const confirm = vi.spyOn(window, "confirm");
    fireEvent.click(screen.getByRole("button", { name: /Second step/ }));
    expect(onSelect).toHaveBeenCalledWith(ids[1]);
    expect(confirm).not.toHaveBeenCalled();
  });

  test("saving an edited title does not ask to discard it", async () => {
    const { patchNode } = setup();
    const confirm = vi.spyOn(window, "confirm");
    await flush();
    fireEvent.input(screen.getByLabelText("Step title"), { target: { value: "Saved title" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save title" }));
    await Promise.resolve();
    expect(patchNode).toHaveBeenCalledWith(ids[0], expect.objectContaining({ title: "Saved title" }));
    expect(confirm).not.toHaveBeenCalled();
  });
});
