import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";
import type { NodeResponse } from "../../../lib/api/modules/learning-guides.api";
import { learningStudyPath } from "../../../lib/learning/paths";
import { GuideOutline } from "./GuideOutline";

afterEach(cleanup);

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

const ids = [
  "11111111-1111-4111-8111-111111111111",
  "22222222-2222-4222-8222-222222222222",
  "33333333-3333-4333-8333-333333333333",
  "44444444-4444-4444-8444-444444444444",
] as const;

function node(
  id: string,
  parentId: string | null,
  position: number,
  title: string,
): NodeResponse {
  return {
    id,
    parentId,
    title,
    position,
    required: true,
    draft: false, completionMode: "structural",
    contentRevision: "1",
    requirementRevision: "1",
    completed: false,
  };
}

function fourLevelTree(longLeafTitle: string): NodeResponse[] {
  return [
    node(ids[0], null, 0, "Level one — root"),
    node(ids[1], ids[0], 0, "Level two — branch"),
    node(ids[2], ids[1], 0, "Level three — nested"),
    node(ids[3], ids[2], 0, longLeafTitle),
  ];
}

describe("GuideOutline", () => {
  test("renders study links for four nested levels", async () => {
    const nodes = fourLevelTree("Level four — leaf");
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} currentNodeId={ids[2]} />);
    fireEvent.click(view.getByRole("button", { name: "Expand all" }));
    await flush();
    for (const id of ids) {
      const href = learningStudyPath(guideId, id);
      expect(view.getByRole("link", { name: new RegExp(nodes.find((n) => n.id === id)!.title.slice(0, 12)) })).toHaveAttribute(
        "href",
        href,
      );
    }
    expect(view.container.querySelectorAll("ul").length).toBeGreaterThanOrEqual(4);
    expect(view.getByRole("link", { name: /Level three/ })).toHaveAttribute("aria-current", "page");
  });

  test("structure actions appear on the selected step", async () => {
    const nodes = fourLevelTree("Leaf step");
    const onSelect = () => {};
    const view = render(() => (
      <GuideOutline guideId={guideId} nodes={nodes} currentNodeId={ids[0]} onSelect={onSelect} showActions />
    ));
    await flush();
    expect(view.getByRole("button", { name: /Level one/ , pressed: true })).toHaveClass("min-h-11");
    expect(view.getAllByRole("link", { name: "Study" }).length).toBe(1);
    expect(view.getAllByRole("link", { name: "Content" }).length).toBe(1);
  });

  test("shows required subtree progress and leaf completion indicators", async () => {
    const nodes = fourLevelTree("Leaf step");
    nodes[2] = { ...nodes[2]!, completed: true };
    nodes[3] = { ...nodes[3]!, required: false, completed: true };
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} currentNodeId={ids[3]} />);
    await flush();
    expect(view.getByRole("progressbar", { name: "Level one — root completion" })).toHaveAttribute("aria-valuemax", "3");
    expect(view.getByRole("progressbar", { name: "Level one — root completion" })).toHaveAttribute("aria-valuenow", "1");
    expect(view.getByLabelText("Completed")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Collapse all" }));
    await flush();
    expect(view.queryByText("Leaf step")).not.toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Locate current step" }));
    await flush();
    expect(view.getByText("Leaf step")).toBeInTheDocument();
  });

  test("distinguishes a completed parent from its incomplete subtree", async () => {
    const nodes = fourLevelTree("Pending leaf");
    nodes[0] = { ...nodes[0]!, completed: true };
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} currentNodeId={ids[0]} />);
    await flush();
    expect(view.getByText("Done")).toBeInTheDocument();
    expect(view.getByRole("progressbar", { name: "Level one — root completion" })).toHaveAttribute("aria-valuenow", "1");
    expect(view.getByRole("progressbar", { name: "Level one — root completion" })).toHaveAttribute("aria-valuemax", "4");
    expect(view.getByRole("link", { name: /Level one/ }).closest("[data-current]")).toHaveAttribute("data-current", "true");
  });

  test("keeps manually collapsed branches closed across progress-only tree updates", async () => {
    const [nodes, setNodes] = createSignal(fourLevelTree("Leaf step"));
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes()} currentNodeId={ids[3]} />);
    await flush();
    fireEvent.click(view.getByRole("button", { name: "Collapse Level one — root" }));
    await flush();
    expect(view.queryByText("Level two — branch")).not.toBeInTheDocument();

    setNodes((rows) => rows.map((row) => ({ ...row, completed: row.id === ids[2] })));
    await flush();
    expect(view.queryByText("Level two — branch")).not.toBeInTheDocument();
    expect(view.getByRole("button", { name: "Expand Level one — root" })).toBeInTheDocument();
  });

  test("global expand/collapse preserves individual branch toggles", async () => {
    const nodes = fourLevelTree("Leaf step");
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} />);
    fireEvent.click(view.getByRole("button", { name: "Expand all" }));
    await flush();
    expect(view.getByText("Leaf step")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Collapse Level one — root" }));
    await flush();
    expect(view.queryByText("Leaf step")).not.toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Expand Level one — root" }));
    await flush();
    expect(view.getByText("Leaf step")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Collapse all" }));
    await flush();
    expect(view.queryByText("Level two — branch")).not.toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Expand Level one — root" }));
    await flush();
    expect(view.getByText("Level two — branch")).toBeInTheDocument();
    expect(view.queryByText("Leaf step")).not.toBeInTheDocument();
  });

  test("accepts precomputed subtree progress and updates when parent changes it", async () => {
    const nodes = fourLevelTree("Leaf step");
    const [progress, setProgress] = createSignal(new Map([
      [ids[0], { completed: 2, total: 4 }],
      [ids[1], { completed: 1, total: 3 }],
      [ids[2], { completed: 0, total: 2 }],
      [ids[3], { completed: 0, total: 1 }],
    ]));
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} progressByNode={progress()} />);
    await flush();
    const bar = view.getByRole("progressbar", { name: "Level one — root completion" });
    expect(bar).toHaveAttribute("aria-valuenow", "2");
    setProgress((current) => new Map(current).set(ids[0], { completed: 3, total: 4 }));
    await flush();
    expect(bar).toHaveAttribute("aria-valuenow", "3");
  });

  test("a 500-node expanded curriculum preserves every selectable row", async () => {
    const idAt = (index: number) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;
    const nodes = Array.from({ length: 500 }, (_, i) =>
      node(idAt(i), i === 0 ? null : idAt(Math.floor((i - 1) / 5)), i, `Step ${i + 1}`),
    );
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} />);
    fireEvent.click(view.getByRole("button", { name: "Expand all" }));
    await flush();
    expect(view.container.querySelectorAll(".outline-row")).toHaveLength(500);
    expect(view.getByRole("link", { name: "Step 500" }))
      .toHaveAttribute("href", learningStudyPath(guideId, idAt(499)));

    fireEvent.click(view.getByRole("button", { name: "Collapse all" }));
    await flush();
    expect(view.container.querySelectorAll(".outline-row")).toHaveLength(1);
    fireEvent.click(view.getByRole("button", { name: "Expand Step 1" }));
    await flush();
    expect(view.container.querySelectorAll(".outline-row")).toHaveLength(6);
  });

  test("compact subtree progress still announces required-step totals", async () => {
    const nodes = fourLevelTree("Borrowing and ownership");
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} />);
    await flush();
    const summary = view.getByLabelText("0 of 4 required steps completed");
    expect(summary).toHaveClass("w-14");
    expect(summary).toHaveTextContent("0/4");
    expect(view.getByRole("progressbar", { name: "Level one — root completion" }))
      .toHaveAttribute("aria-valuemax", "4");
  });

  test("very long leaf title renders without error", async () => {
    const longTitle = `${"DeepTitleSegment".repeat(15)}-end`;
    const nodes = fourLevelTree(longTitle);
    const view = render(() => <GuideOutline guideId={guideId} nodes={nodes} />);
    fireEvent.click(view.getByRole("button", { name: "Expand all" }));
    await flush();
    expect(view.getByText(longTitle)).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: "Collapse all" }));
    await flush();
    expect(view.queryByText(longTitle)).not.toBeInTheDocument();
  });
});