import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { flush } from "solid-js";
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
  completionMode: completionMode.Manual,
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
    renderStudy({ node: { ...root, completionMode: completionMode.Gated } });
    expect(screen.queryByRole("button", { name: "Mark complete" })).not.toBeInTheDocument();
    expect(screen.getByText(/Pass the required assessments/)).toBeInTheDocument();
  });

  test("keeps content available after resume persistence fails", () => {
    renderStudy({ resumeWarning: "Reading position could not be saved." });
    expect(screen.getByText("Reading position could not be saved.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Interrupts", level: 1 })).toBeInTheDocument();
  });
});
