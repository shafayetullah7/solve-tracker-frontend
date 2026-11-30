import { describe, expect, it } from "vitest";
import { arrangeDiagram } from "./diagram-layout";
import type { DiagramPayload } from "../../components/learning/blocks/DiagramPreview";

const sample: DiagramPayload = {
  title: "Flow",
  nodes: [
    { id: "start", label: "Start", shape: "terminal", x: 250, y: 100 },
    { id: "left", label: "Left", shape: "box", x: 750, y: 100 },
    { id: "right", label: "Right", shape: "box", x: 200, y: 900 },
    { id: "end", label: "End", shape: "terminal", x: 500, y: 350 },
  ],
  edges: [
    { from: "start", to: "left" },
    { from: "start", to: "right" },
    { from: "left", to: "end" },
    { from: "right", to: "end" },
  ],
};

describe("arrangeDiagram", () => {
  it("preserves order, labels, IDs and edges, and is deterministic", () => {
    const arranged = arrangeDiagram(sample);
    expect(arranged.nodes.map((node) => node.id)).toEqual(sample.nodes.map((node) => node.id));
    expect(arranged.edges).toEqual(sample.edges);
    expect(arranged.nodes[0]?.y).toBeLessThan(arranged.nodes[1]!.y);
    expect(arranged.nodes[1]?.y).toBe(arranged.nodes[2]?.y);
    expect(arranged.nodes[1]?.x).toBeLessThan(arranged.nodes[2]!.x);
    expect(arranged.nodes[3]?.y).toBeGreaterThan(arranged.nodes[2]!.y);
    expect(arrangeDiagram(arranged)).toEqual(arranged);
    expect(arranged.nodes.every((node) =>
      node.x >= 60 && node.x <= 940 && node.y >= 45 && node.y <= 955,
    )).toBe(true);
  });

  it("terminates with cycles and disconnected nodes", () => {
    const cyclic: DiagramPayload = {
      ...sample,
      edges: [
        { from: "left", to: "right" },
        { from: "right", to: "left" },
      ],
    };
    const arranged = arrangeDiagram(cyclic);
    expect(arranged.nodes).toHaveLength(4);
    expect(arranged.nodes.map((n) => n.id)).toEqual(sample.nodes.map((n) => n.id));
    expect(arrangeDiagram(arranged)).toEqual(arranged);
  });

  it("keeps single-node diagrams centered", () => {
    const arranged = arrangeDiagram({ ...sample, nodes: [sample.nodes[0]!], edges: [] });
    expect(arranged.nodes[0]).toMatchObject({ x: 500, y: 500 });
  });
});
