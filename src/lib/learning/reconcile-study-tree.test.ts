import { describe, expect, test } from "vitest";
import type { NodeResponse, TreeResponse } from "../api/modules/learning-guides.api";
import { reconcileStudyTree } from "./reconcile-study-tree";

const node = (id: string, completed: boolean): NodeResponse => ({
  id, parentId: null, title: id, position: 0, required: true, completed,
  draft: false, completionMode: "manual", contentRevision: "1", requirementRevision: "1",
});
const tree = (nodes: NodeResponse[], completed: number): TreeResponse => ({
  structureRevision: "1", nodes,
  progress: { totalRequired: nodes.length, completedRequired: completed, percent: Math.round(completed * 100 / nodes.length) },
});

describe("reconcileStudyTree", () => {
  test("reuses unchanged nodes while updating changed completion and aggregate progress", () => {
    const oldA = node("a", false);
    const oldB = node("b", false);
    const prev = tree([oldA, oldB], 0);
    const next = tree([node("a", false), node("b", true)], 1);
    const merged = reconcileStudyTree(prev, next);
    expect(merged.nodes[0]).toBe(oldA);
    expect(merged.nodes[1]).not.toBe(oldB);
    expect(merged.nodes[1].completed).toBe(true);
    expect(merged.progress.completedRequired).toBe(1);
    expect(merged.progress.percent).toBe(50);
  });

  test("a new guide tree is used as-is and structural edits are not hidden", () => {
    const a = node("a", false);
    const initial = tree([a], 0);
    expect(reconcileStudyTree(undefined, initial)).toBe(initial);
    const updated = tree([{ ...a, title: "Renamed" }, node("b", false)], 0);
    const merged = reconcileStudyTree(initial, updated);
    expect(merged.nodes[0]).not.toBe(a);
    expect(merged.nodes[0].title).toBe("Renamed");
    expect(merged.nodes).toHaveLength(2);
  });
});
