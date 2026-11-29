import { describe, expect, test } from "vitest";
import { searchOutline } from "./outline-search";

const nodes = [
  { id: "root", parentId: null, title: "Foundations" },
  { id: "cpu", parentId: "root", title: "CPU architecture" },
  { id: "irq", parentId: "cpu", title: "Interrupts" },
  { id: "timer", parentId: "root", title: "Timers" },
];

describe("searchOutline", () => {
  test("keeps the original hierarchy and only counts matching titles", () => {
    const result = searchOutline(nodes, "  INTERRUPTS ");
    expect(result.matches).toBe(1);
    expect(result.nodes.map((node) => node.id)).toEqual(["root", "cpu", "irq"]);
  });

  test("clearing search restores every step", () => {
    expect(searchOutline(nodes, "missing").nodes).toEqual([]);
    expect(searchOutline(nodes, " ").nodes).toBe(nodes);
  });

  test("terminates even with a cyclic parent relationship", () => {
    expect(searchOutline([{ id: "a", parentId: "b", title: "A" }, { id: "b", parentId: "a", title: "B" }], "A").nodes).toHaveLength(2);
  });
});
