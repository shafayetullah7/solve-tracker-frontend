import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import type { NodeResponse } from "../../../lib/api/modules/learning-guides.api";
import { GuideSectionProgress } from "./GuideSectionProgress";

afterEach(cleanup);

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const nodeIds: Record<string, string> = {
  root: "11111111-1111-4111-8111-111111111111",
  child: "22222222-2222-4222-8222-222222222222",
  optional: "33333333-3333-4333-8333-333333333333",
  other: "44444444-4444-4444-8444-444444444444",
  "Optional section": "55555555-5555-4555-8555-555555555555",
};

function node(id: string, parentId: string | null, required: boolean, completed: boolean, position = 0): NodeResponse {
  return { id: nodeIds[id]!, title: id, parentId: parentId ? nodeIds[parentId]! : null, required, completed, position, draft: false, completionMode: "manual", contentRevision: "1", requirementRevision: "1" };
}

describe("GuideSectionProgress", () => {
  test("summarizes only root sections and counts nested required steps once", () => {
    const nodes = [
      node("root", null, true, false),
      node("child", "root", true, true),
      node("optional", "root", false, true),
      node("other", null, true, true, 1),
    ];
    const view = render(() => <GuideSectionProgress guideId={guideId} nodes={nodes} />);
    expect(view.getByRole("progressbar", { name: "root required steps" })).toHaveAttribute("aria-valuenow", "1");
    expect(view.getByRole("progressbar", { name: "root required steps" })).toHaveAttribute("aria-valuemax", "2");
    expect(view.getAllByRole("progressbar")).toHaveLength(2);
    expect(view.queryByRole("progressbar", { name: "child required steps" })).not.toBeInTheDocument();
  });
  test("reports optional-only root without dividing by zero", () => {
    const view = render(() => <GuideSectionProgress guideId={guideId} nodes={[node("Optional section", null, false, true)]} />);
    expect(view.getByText("Optional only")).toBeInTheDocument();
    expect(view.queryByRole("progressbar")).not.toBeInTheDocument();
  });
});
