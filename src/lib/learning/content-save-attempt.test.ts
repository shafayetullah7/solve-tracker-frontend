import { describe, expect, test, vi } from "vitest";
import { planContentSaveAttempt } from "./content-save-attempt";

const initial = [{ type: "text" as const, payload: { body: "First" } }];

describe("planContentSaveAttempt", () => {
  test("retries an uncertain save with the identical operation ID", () => {
    const nextId = vi.fn().mockReturnValue("op-1");
    const first = planContentSaveAttempt(undefined, "guide-a", "node-a", "1", initial, nextId);
    const retry = planContentSaveAttempt(first, "guide-a", "node-a", "1", initial.map((block) => ({ ...block })), nextId);
    expect(retry).toBe(first);
    expect(nextId).toHaveBeenCalledTimes(1);
  });

  test("creates a new ID for changed content, revisions, or target nodes", () => {
    let count = 0;
    const nextId = () => String(++count);
    const first = planContentSaveAttempt(undefined, "g", "n", "1", initial, nextId);
    const changed = planContentSaveAttempt(first, "g", "n", "1", [{ type: "text", payload: { body: "Second" } }], nextId);
    const revised = planContentSaveAttempt(changed, "g", "n", "2", initial, nextId);
    const switched = planContentSaveAttempt(revised, "g", "another", "2", initial, nextId);
    expect([first.operationId, changed.operationId, revised.operationId, switched.operationId]).toEqual(["1", "2", "3", "4"]);
  });
});
