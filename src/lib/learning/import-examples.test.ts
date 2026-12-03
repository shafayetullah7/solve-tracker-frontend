import { describe, expect, test } from "vitest";
import { jsonImportExample } from "./import-examples";

describe("learning import examples", () => {
  test("portable JSON example covers every supported non-image block type", () => {
    const guide = JSON.parse(jsonImportExample);
    expect(guide.schemaVersion).toBe(1);
    expect(guide.title.length).toBeGreaterThan(0);
    expect(guide.description.length).toBeGreaterThan(0);
    expect(guide.mediaManifest).toEqual([]);
    expect(guide.nodes.length).toBeGreaterThan(2);

    const nodeKeys = new Set(guide.nodes.map((node: { localKey: string }) => node.localKey));
    for (const node of guide.nodes) {
      expect(nodeKeys.has(node.localKey)).toBe(true);
      if (node.parentLocalKey !== null) expect(nodeKeys.has(node.parentLocalKey)).toBe(true);
      expect(typeof node.required).toBe("boolean");
      expect(["structural", "manual", "gated"]).toContain(node.completionMode);
      expect(Array.isArray(node.blocks)).toBe(true);
    }
    const types = new Set(guide.nodes.flatMap((node: { blocks: { type: string }[] }) => node.blocks.map((block) => block.type)));
    expect([...types].sort()).toEqual(["checklist", "code", "link", "problem", "text"]);
    expect(guide.nodes.some((node: { required: boolean }) => !node.required)).toBe(true);
    expect(guide.nodes.some((node: { parentLocalKey: string | null }) => node.parentLocalKey !== null)).toBe(true);
  });
});
