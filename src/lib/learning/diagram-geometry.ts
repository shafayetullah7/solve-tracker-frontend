import type { DiagramPayload } from "../../components/learning/blocks/DiagramPreview";

type Node = DiagramPayload["nodes"][number];
const HALF_WIDTH = 90;
const HALF_HEIGHT = 38;

/** Intersect a center-to-center ray with the source/target shape boundary. */
export function diagramEdgeEndpoints(from: Node, to: Node) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (dx === 0 && dy === 0) return null;
  const scale = (node: Node) => {
    if (node.shape === "decision") {
      // Diamond equation: |x|/90 + |y|/76 = 1.
      return 1 / (Math.abs(dx) / HALF_WIDTH + Math.abs(dy) / 76);
    }
    // Rectangles and rounded terminals use an approximate rectangular
    // intersection, avoiding lines through their labels.
    return Math.min(
      dx === 0 ? Infinity : HALF_WIDTH / Math.abs(dx),
      dy === 0 ? Infinity : HALF_HEIGHT / Math.abs(dy),
    );
  };
  const startScale = Math.min(scale(from), 0.48);
  const endScale = Math.min(scale(to), 0.48);
  return {
    x1: from.x + dx * startScale,
    y1: from.y + dy * startScale,
    x2: to.x - dx * endScale,
    y2: to.y - dy * endScale,
  };
}
