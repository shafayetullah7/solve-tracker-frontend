import { describe, expect, test } from "vitest";
import type { NodeResponse } from "../api/modules/learning-guides.api";
import { chooseGuideNextStep } from "./guide-next-step";

function node(id: string, required: boolean, completed: boolean): NodeResponse {
  return { id, title: id, parentId: null, position: 0, required, completed, draft: false, completionMode: "manual", contentRevision: "1", requirementRevision: "1" };
}

describe("chooseGuideNextStep", () => {
  test("shows empty when there are no steps", () => {
    expect(chooseGuideNextStep([], null)).toEqual({ node: undefined, reason: "empty" });
  });
  test("uses an unfinished saved resume point even if optional", () => {
    const nodes = [node("required", true, false), node("optional", false, false)];
    expect(chooseGuideNextStep(nodes, "optional")).toEqual({ node: nodes[1], reason: "resume" });
  });
  test("falls back to first unfinished required step for stale or completed resume", () => {
    const nodes = [node("done", true, true), node("parent", true, false), node("child", true, false)];
    expect(chooseGuideNextStep(nodes, "done")).toEqual({ node: nodes[1], reason: "required" });
    expect(chooseGuideNextStep(nodes, "missing")).toEqual({ node: nodes[1], reason: "required" });
  });
  test("does not claim completion for a guide with no required steps", () => {
    const nodes = [node("optional", false, false)];
    expect(chooseGuideNextStep(nodes, null)).toEqual({ node: nodes[0], reason: "optional" });
  });
  test("resumes optional-only guides at their saved unfinished position", () => {
    const nodes = [node("first", false, true), node("current", false, false)];
    expect(chooseGuideNextStep(nodes, "current")).toEqual({ node: nodes[1], reason: "resume" });
  });
  test("completed required curriculum is for review, not a new task", () => {
    const nodes = [node("done", true, true), node("optional", false, false)];
    expect(chooseGuideNextStep(nodes, "optional")).toEqual({ node: nodes[0], reason: "review" });
  });
});
