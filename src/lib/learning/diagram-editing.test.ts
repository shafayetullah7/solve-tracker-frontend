import { describe, expect, it } from "vitest";
import { canUseDiagramConnection, changeConnection, diagramCrowdingCount, nextUnusedConnection } from "./diagram-editing";
import type { DiagramPayload } from "../../components/learning/blocks/DiagramPreview";

const sample: DiagramPayload = {
  title: "Flow",
  nodes: [
    { id: "a", label: "Start", shape: "terminal", x: 200, y: 200 },
    { id: "b", label: "Check", shape: "decision", x: 500, y: 400 },
    { id: "c", label: "Done", shape: "box", x: 800, y: 700 },
  ],
  edges: [{ from: "a", to: "b" }, { from: "a", to: "c" }],
};

describe("diagram connection editing", () => {
  it("selects the first unused pair and respects the hard cap", () => {
    expect(nextUnusedConnection(sample)).toEqual({ from: "b", to: "a" });
    expect(nextUnusedConnection({ ...sample, edges: Array.from({ length: 80 }, () => sample.edges[0]!) })).toBeUndefined();
  });
  it("rejects self-connections, duplicates and unknown endpoints without altering data", () => {
    expect(canUseDiagramConnection(sample, "a", "a")).toBe(false);
    expect(canUseDiagramConnection(sample, "a", "c", 0)).toBe(false);
    expect(changeConnection(sample, 0, "from", "b")).toBe(sample);
    expect(changeConnection(sample, 0, "to", "c")).toBe(sample);
    expect(changeConnection(sample, 0, "to", "missing")).toBe(sample);
  });
  it("updates valid endpoints without touching other connections or node identities", () => {
    const changed = changeConnection(sample, 1, "from", "b");
    expect(changed.edges).toEqual([{ from: "a", to: "b" }, { from: "b", to: "c" }]);
    expect(changed.nodes).toBe(sample.nodes);
  });
});

describe("diagram crowding", () => {
  it("reports nearby overlapping shapes without mutating coordinates", () => {
    expect(diagramCrowdingCount(sample)).toBe(0);
    const crowded = { ...sample, nodes: [sample.nodes[0]!, { ...sample.nodes[1]!, x: 210, y: 220 }, sample.nodes[2]!] };
    expect(diagramCrowdingCount(crowded)).toBe(1);
    expect(sample.nodes[1]?.x).toBe(500);
  });
});
