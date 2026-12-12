import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { NodeResponse } from "../../../lib/api/modules/learning-guides.api";
import { learningStructurePath, learningStudyPath } from "../../../lib/learning/paths";
import { completionMode } from "../../../lib/learning/completion-modes";
import { StudyShell } from "./StudyShell";

afterEach(cleanup);

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const root: NodeResponse = {
  id: "11111111-1111-4111-8111-111111111111",
  parentId: null,
  title: "Interrupts",
  position: 0,
  required: true,
  draft: false, completionMode: completionMode.Manual,
  contentRevision: "1",
  requirementRevision: "1",
  completed: false,
};
const next: NodeResponse = {
  ...root,
  id: "22222222-2222-4222-8222-222222222222",
  position: 1,
  title: "Timers",
};

function renderStudy(overrides: Partial<Parameters<typeof StudyShell>[0]> = {}) {
  const onToggleComplete = vi.fn();
  const view = render(() => (
    <StudyShell
      guideId={guideId}
      client={{ request: async () => ({ nodeId: root.id, body: "", revision: "0", updatedAt: null }) }}
      guideTitle="Embedded foundations"
      node={root}
      nodes={[root, next]}
      blocks={[]}
      contentRevision="1"
      progress={{ totalRequired: 2, completedRequired: 0, percent: 0 }}
      contentLoading={false}
      completePending={false}
      onToggleComplete={onToggleComplete}
      {...overrides}
    />
  ));
  return { view, onToggleComplete };
}

describe("StudyShell", () => {
  test("shows actual progress, lesson and navigation", () => {
    renderStudy();
    expect(screen.getByRole("heading", { name: "Interrupts", level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Guide completion" })).toHaveAttribute("aria-valuenow", "0");
    expect(screen.getByRole("link", { name: /Next.*Timers/ })).toHaveAttribute("href", learningStudyPath(guideId, next.id));
    expect(screen.getByRole("link", { name: "Manage curriculum" })).toHaveAttribute("href", learningStructurePath(guideId, root.id));
    expect(screen.queryByText("Add child step")).not.toBeInTheDocument();
  });

  test("does not render the removed reading-size preference control", () => {
    const { view } = renderStudy();
    expect(screen.queryByRole("combobox", { name: "Reading text size" })).not.toBeInTheDocument();
    expect(view.container.querySelector(".learning-reading-size")).toBeNull();
    expect(view.container.querySelector(".study-workspace")).not.toHaveAttribute("data-reading-size");
  });

  test("discloses the outline and dispatches explicit completion", async () => {
    const { view, onToggleComplete } = renderStudy();
    const workspace = view.container.querySelector(".study-workspace");
    expect(workspace).toHaveAttribute("data-outline", "expanded");
    fireEvent.click(screen.getByText("Hide outline"));
    await flush();
    expect(workspace).toHaveAttribute("data-outline", "collapsed");
    fireEvent.click(screen.getByRole("button", { name: "Mark complete" }));
    expect(onToggleComplete).toHaveBeenCalledTimes(1);
  });

  test("does not offer manual completion for a gated step", () => {
    renderStudy({ node: { ...root, draft: false, completionMode: completionMode.Gated } });
    expect(screen.queryByRole("button", { name: "Mark complete" })).not.toBeInTheDocument();
    expect(screen.getByText(/Pass the required assessments/)).toBeInTheDocument();
  });

  test("lets readers complete structural steps, which count toward progress", () => {
    const structural = { ...root, completed: false, completionMode: completionMode.Structural };
    const { onToggleComplete } = renderStudy({ node: structural, nodes: [structural, { ...next, parentId: root.id }] });
    expect(screen.getByText("Section")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Step completion guidance" })).toHaveTextContent("Mark this section complete");
    fireEvent.click(screen.getByRole("button", { name: "Mark complete" }));
    expect(onToggleComplete).toHaveBeenCalledTimes(1);
    cleanup();
    renderStudy({ node: structural, nodes: [structural] });
    expect(screen.getByRole("button", { name: "Mark complete" })).toBeInTheDocument();
    expect(screen.queryByText("Structural")).not.toBeInTheDocument();
    expect(screen.queryByText(/doesn’t count toward your progress/)).not.toBeInTheDocument();
  });

  test("explains manual completion and allows returning from mobile curriculum", async () => {
    const { view } = renderStudy();
    expect(screen.getByRole("region", { name: "Step completion guidance" })).toHaveTextContent("Mark this step complete");
    expect(screen.getByText("Required")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Curriculum" }));
    await flush();
    expect(view.container.querySelector(".study-workspace")).toHaveAttribute("data-mobile-outline", "expanded");
    fireEvent.click(screen.getByRole("button", { name: "Close curriculum" }));
    await flush();
    expect(view.container.querySelector(".study-workspace")).toHaveAttribute("data-mobile-outline", "collapsed");
  });

  test("opens the outline as a right-side panel on narrow screens", async () => {
    let report: ((entries: Array<{ contentRect: { width: number } }>) => void) | undefined;
    vi.stubGlobal("ResizeObserver", class {
      constructor(callback: typeof report) { report = callback; }
      observe() {}
      disconnect() {}
    });
    try {
      const scroller = document.createElement("div");
      scroller.className = "workspace-main";
      document.body.append(scroller);
      render(() => (
        <StudyShell
          guideId={guideId}
          client={{ request: async () => ({ nodeId: root.id, body: "", revision: "0", updatedAt: null }) }}
          guideTitle="Embedded foundations" node={root} nodes={[root, next]} blocks={[]} contentRevision="1"
          progress={{ totalRequired: 2, completedRequired: 0, percent: 0 }}
          contentLoading={false} completePending={false} onToggleComplete={() => {}}
        />
      ), { container: scroller });
      await flush();
      report?.([{ contentRect: { width: 600 } }]);
      await flush();
      expect(screen.queryByRole("dialog", { name: "Curriculum" })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Curriculum" }));
      await flush();
      const drawer = screen.getByRole("dialog", { name: "Curriculum" });
      expect(scroller.contains(drawer)).toBe(false);
      expect(scroller.style.overflowY).toBe("hidden");
      fireEvent.keyDown(document, { key: "Escape" });
      await flush();
      expect(screen.queryByRole("dialog", { name: "Curriculum" })).not.toBeInTheDocument();
      expect(scroller.style.overflowY).toBe("");
      fireEvent.click(screen.getByRole("button", { name: "Curriculum" }));
      await flush();
      fireEvent.click(document.querySelector(".workspace-side-panel-backdrop")!);
      await flush();
      expect(screen.queryByRole("dialog", { name: "Curriculum" })).not.toBeInTheDocument();
      scroller.remove();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test("shows section progress without treating a completed descendant as the parent's own completion", () => {
    const child = { ...next, parentId: root.id, completed: true };
    renderStudy({ nodes: [root, child] });
    expect(screen.getByRole("region", { name: "Step completion guidance" })).toHaveTextContent("This section: 1 of 2 required steps completed");
    expect(screen.getByText("Not completed")).toBeInTheDocument();
  });

  test("separates next unfinished required step from sequential navigation", () => {
    renderStudy({ node: { ...root, completed: true }, nodes: [{ ...root, completed: true }, next] });
    expect(screen.getByText(/Next unfinished required step:/)).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Timers" }).some((link) => link.getAttribute("href") === learningStudyPath(guideId, next.id))).toBe(true);
    expect(screen.getByRole("link", { name: /Next.*Timers/ })).toBeInTheDocument();
  });

  test("preserves curriculum search and workspace identity when the selected node changes", async () => {
    const [current, setCurrent] = createSignal(root);
    const view = render(() => (
      <StudyShell
        guideId={guideId}
        client={{ request: async () => ({ nodeId: root.id, body: "", revision: "0", updatedAt: null }) }}
        guideTitle="Embedded foundations"
        node={current()}
        nodes={[root, next]}
        blocks={[]}
        contentRevision="1"
        progress={{ totalRequired: 2, completedRequired: 0, percent: 0 }}
        contentLoading={false}
        completePending={false}
        onToggleComplete={() => undefined}
      />
    ));
    const shell = view.container.querySelector(".study-workspace");
    const input = screen.getByPlaceholderText("Search curriculum…") as HTMLInputElement;
    fireEvent.input(input, { target: { value: "Timers" } });
    await flush();
    expect(input.value).toBe("Timers");

    setCurrent(next);
    await flush();
    expect(view.container.querySelector(".study-workspace")).toBe(shell);
    expect(screen.getByPlaceholderText("Search curriculum…")).toBe(input);
    expect(input.value).toBe("Timers");
    expect(view.container.querySelector(".study-curriculum a[aria-current=page]")).toHaveAttribute("href", learningStudyPath(guideId, next.id));
  });

  test("retains curriculum scroll and outline state when selecting another step", async () => {
    const [current, setCurrent] = createSignal(root);
    const view = render(() => (
      <StudyShell
        guideId={guideId}
        client={{ request: async () => ({ nodeId: root.id, body: "", revision: "0", updatedAt: null }) }}
        guideTitle="Embedded foundations"
        node={current()}
        nodes={[root, next]}
        blocks={[]}
        contentRevision="1"
        progress={{ totalRequired: 2, completedRequired: 0, percent: 0 }}
        contentLoading={false}
        completePending={false}
        onToggleComplete={() => undefined}
      />
    ));
    const scrollPane = view.container.querySelector(".study-curriculum-scroll") as HTMLElement;
    scrollPane.scrollTop = 245;
    fireEvent.click(screen.getByRole("button", { name: "Hide outline" }));
    await flush();
    expect(view.container.querySelector(".study-workspace")).toHaveAttribute("data-outline", "collapsed");

    setCurrent(next);
    await flush();
    expect(view.container.querySelector(".study-curriculum-scroll")).toBe(scrollPane);
    expect(scrollPane.scrollTop).toBe(245);
    expect(view.container.querySelector(".study-workspace")).toHaveAttribute("data-outline", "collapsed");
    expect(screen.getByRole("heading", { name: "Timers", level: 1 })).toBeInTheDocument();
  });

  test("keeps content available after resume persistence fails", () => {
    renderStudy({ resumeWarning: "Reading position could not be saved." });
    expect(screen.getByText("Reading position could not be saved.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Interrupts", level: 1 })).toBeInTheDocument();
  });
});
