import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import type { NodeResponse } from "../../../lib/api/modules/learning-guides.api";
import { GuideSectionProgress } from "./GuideSectionProgress";

afterEach(cleanup);

function node(id: string, parentId: string | null, required: boolean, completed: boolean, position = 0): NodeResponse {
  return { id, title: id, parentId, required, completed, position, completionMode: "manual", contentRevision: "1", requirementRevision: "1" };
}

describe("GuideSectionProgress", () => {
  test("summarizes only root sections and counts nested required steps once", () => {
    const nodes = [
      node("root", null, true, false),
      node("child", "root", true, true),
      node("optional", "root", false, true),
      node("other", null, true, true, 1),
    ];
    const view = render(() => <GuideSectionProgress guideId="guide" nodes={nodes} />);
    expect(view.getByRole("progressbar", { name: "root required steps" })).toHaveAttribute("aria-valuenow", "1");
    expect(view.getByRole("progressbar", { name: "root required steps" })).toHaveAttribute("aria-valuemax", "2");
    expect(view.getAllByRole("progressbar")).toHaveLength(2);
    expect(view.queryByRole("progressbar", { name: "child required steps" })).not.toBeInTheDocument();
  });
  test("reports optional-only root without dividing by zero", () => {
    const view = render(() => <GuideSectionProgress guideId="guide" nodes={[node("Optional section", null, false, true)]} />);
    expect(view.getByText("Optional only")).toBeInTheDocument();
    expect(view.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
