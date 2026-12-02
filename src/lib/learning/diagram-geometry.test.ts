import { describe, expect, it } from "vitest";
import { diagramEdgeEndpoints } from "./diagram-geometry";
import type { DiagramPayload } from "../../components/learning/blocks/DiagramPreview";

type Node = DiagramPayload["nodes"][number];
const box: Node = { id: "a", label: "A", shape: "box", x: 200, y: 200 };
const diamond: Node = { id: "b", label: "B", shape: "decision", x: 500, y: 200 };

describe("diagramEdgeEndpoints", () => {
  it("positions horizontal edges on node borders, not their centers", () => {
    const path = diagramEdgeEndpoints(box, diamond);
    expect(path).toEqual({ x1: 290, y1: 200, x2: 410, y2: 200 });
  });

  it("returns finite endpoints for vertical edges and opposing directions", () => {
    const below: Node = { ...diamond, x: 200, y: 600 };
    const path = diagramEdgeEndpoints(box, below);
    expect(path?.y1).toBeGreaterThan(box.y);
    expect(path?.y2).toBeLessThan(below.y);
    expect(path?.x1).toBe(200);
    expect(path?.x2).toBe(200);
  });

  it("handles overlapping centers without NaN", () => {
    expect(diagramEdgeEndpoints(box, { ...diamond, x: box.x, y: box.y })).toBeNull();
  });
});
