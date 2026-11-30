import { describe, expect, it } from "vitest";
import { duplicateLearningBlock } from "./duplicate-learning-block";
import type { ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type Block = ReplaceNodeContentInput["blocks"][number];
const id = () => "ffffffff-ffff-4fff-8fff-ffffffffffff";

describe("duplicateLearningBlock", () => {
  it("copies activities with new identity and independent content", () => {
    const original: Block = { type: "activity", payload: {
      activityId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      title: "Practice",
      instructions: "Read a register.",
      estimatedMinutes: 30,
    } };
    const copy = duplicateLearningBlock(original, id);
    expect(copy).toMatchObject({ type: "activity", payload: {
      activityId: id(), title: "Practice", instructions: "Read a register.",
    } });
    expect(copy).not.toBe(original);
    expect(original.payload.activityId).not.toBe(id());
  });

  it("refreshes checklist item IDs, preserving their order and labels", () => {
    const original: Block = { type: "checklist", payload: {
      items: [{ id: "old1", label: "First" }, { id: "old2", label: "Second" }],
    } };
    let next = 1;
    const copy = duplicateLearningBlock(original, () => String(next++).padStart(8, "0"));
    expect(copy).toEqual({ type: "checklist", payload: {
      items: [{ id: "00000001", label: "First" }, { id: "00000002", label: "Second" }],
    } });
    if (copy.type !== "checklist") throw new Error("Expected duplicated checklist.");
    expect(copy.payload.items).not.toBe(original.payload.items);
  });

  it("preserves diagram edge references but clones graph objects", () => {
    const original: Block = { type: "diagram", payload: {
      title: "Flow",
      nodes: [
        { id: "start", label: "Start", shape: "terminal", x: 200, y: 120 },
        { id: "done", label: "Done", shape: "box", x: 800, y: 750 },
      ],
      edges: [{ from: "start", to: "done", label: "Next" }],
    } };
    const copy = duplicateLearningBlock(original, id);
    expect(copy).toEqual(original);
    if (copy.type !== "diagram") throw new Error("Expected duplicated diagram.");
    expect(copy.payload.nodes).not.toBe(original.payload.nodes);
    expect(copy.payload.edges).not.toBe(original.payload.edges);
  });

  it("deep copies ordinary reading content", () => {
    const original: Block = { type: "text", payload: { body: "Notes" } };
    const copy = duplicateLearningBlock(original, id);
    expect(copy).toEqual(original);
    expect(copy).not.toBe(original);
    expect(copy.payload).not.toBe(original.payload);
  });
});
