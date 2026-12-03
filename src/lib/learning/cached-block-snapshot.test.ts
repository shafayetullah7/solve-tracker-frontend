import { describe, expect, it, vi } from "vitest";
import { createCachedBlockSnapshot } from "./cached-block-snapshot";

describe("cached immutable content snapshots", () => {
  it("matches full JSON.stringify for editing, reordering, duplication and removal", () => {
    const serialize = createCachedBlockSnapshot<{ type: string; payload: object }>();
    const a = { type: "text", payload: { body: 'hello "world" \\n' } };
    const b = { type: "code", payload: { body: "let x = 1;", language: "ts" } };
    const blocks = [a, b];
    expect(serialize(blocks)).toBe(JSON.stringify(blocks));
    const modified = { ...a, payload: { body: "changed" } };
    const updated = [modified, b];
    expect(serialize(updated)).toBe(JSON.stringify(updated));
    expect(serialize([b, modified])).toBe(JSON.stringify([b, modified]));
    expect(serialize([modified, b, b])).toBe(JSON.stringify([modified, b, b]));
    expect(serialize([b])).toBe(JSON.stringify([b]));
    expect(serialize(blocks)).toBe(JSON.stringify(blocks));
  });

  it("reuses serialized unchanged block objects during a single-block edit", () => {
    const spy = vi.spyOn(JSON, "stringify");
    try {
      const serialize = createCachedBlockSnapshot<{ type: string; payload: object }>();
      const initial = Array.from({ length: 200 }, (_, i) => ({
        type: "text", payload: { body: `Step ${i}` },
      }));
      serialize(initial);
      expect(spy).toHaveBeenCalledTimes(200);
      const changed = initial.slice();
      changed[57] = { ...initial[57], payload: { body: "Edited step" } };
      serialize(changed);
      expect(spy).toHaveBeenCalledTimes(201);
      // Revisiting a previous immutable revision must not serialize again.
      serialize(initial);
      expect(spy).toHaveBeenCalledTimes(201);
    } finally {
      spy.mockRestore();
    }
  });

  it("reports no changes after reverting a block to the saved content", () => {
    const serialize = createCachedBlockSnapshot<{ type: string; payload: { body: string } }>();
    const saved = [{ type: "text", payload: { body: "Original" } }];
    const baseline = serialize(saved);
    expect(serialize([{ type: "text", payload: { body: "Changed" } }])).not.toBe(baseline);
    expect(serialize([{ type: "text", payload: { body: "Original" } }])).toBe(baseline);
  });
});
