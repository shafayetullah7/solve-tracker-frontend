import { describe, expect, test } from "vitest";
import type { NodeResponse } from "../api/modules/learning-guides.api";
import { ancestorIds, sectionProgress } from "./outline-progress";

function node(id: string, parentId: string | null, required = true, completed = false): NodeResponse {
  return { id, parentId, title: id, position: 0, required, completed, draft: false, completionMode: "manual", contentRevision: "1", requirementRevision: "1" };
}

describe("curriculum subtree progress", () => {
  test("counts required descendants and a required parent without optional steps", () => {
    const nodes = [node("root", null), node("a", "root", true, true), node("optional", "root", false, true), node("deep", "a", true, true)];
    const result = sectionProgress(nodes);
    expect(result.get("root")).toEqual({ completed: 2, total: 3 });
    expect(result.get("a")).toEqual({ completed: 2, total: 2 });
    expect(result.get("optional")).toEqual({ completed: 0, total: 0 });
  });

  test("optional parent includes required descendants", () => {
    const result = sectionProgress([node("root", null, false), node("required", "root", true, true)]);
    expect(result.get("root")).toEqual({ completed: 1, total: 1 });
  });

  test("handles unsorted nodes and missing parents", () => {
    const result = sectionProgress([node("leaf", "parent", true, true), node("parent", null), node("orphan", "missing")]);
    expect(result.get("parent")).toEqual({ completed: 1, total: 2 });
    expect(result.get("orphan")).toEqual({ completed: 0, total: 1 });
  });

  test("finds ancestors in root-to-leaf order without loops", () => {
    expect(ancestorIds([node("child", "root"), node("root", null), node("leaf", "child")], "leaf")).toEqual(["root", "child"]);
    expect(ancestorIds([node("a", "b"), node("b", "a")], "a")).toEqual(["b"]);
  });
});
