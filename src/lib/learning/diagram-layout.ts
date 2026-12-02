import type { DiagramPayload } from "../../components/learning/blocks/DiagramPreview";

type Node = DiagramPayload["nodes"][number];

const X_MIN = 110;
const X_MAX = 890;
const Y_MIN = 95;
const Y_MAX = 905;

/**
 * Deterministic, stable layout in a fixed drawing area.
 * Uses the graph's directed structure to place children below their parents.
 * Cycles are allowed, but deliberately do not cause recursive traversal.
 * Ordering and IDs remain unchanged; only x/y are updated.
 */
export function arrangeDiagram(payload: DiagramPayload): DiagramPayload {
  const nodes = payload.nodes;
  if (nodes.length === 0) return payload;
  const ids = new Set(nodes.map((node) => node.id));
  const indegree = new Map(nodes.map((node) => [node.id, 0]));
  const outgoing = new Map(nodes.map((node) => [node.id, [] as string[]]));
  for (const edge of payload.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to) || edge.from === edge.to) continue;
    outgoing.get(edge.from)!.push(edge.to);
    indegree.set(edge.to, (indegree.get(edge.to) ?? 0) + 1);
  }
  const layers = new Map<string, number>();
  const queue: string[] = [];
  for (const node of nodes) if (indegree.get(node.id) === 0) {
    queue.push(node.id);
    layers.set(node.id, 0);
  }
  // Topological layers for acyclic portions. Cyclic leftovers receive a
  // consistent final tier, without an infinite loop or unstable order.
  for (let i = 0; i < queue.length; i++) {
    const from = queue[i]!;
    for (const to of outgoing.get(from) ?? []) {
      layers.set(to, Math.max(layers.get(to) ?? 0, (layers.get(from) ?? 0) + 1));
      indegree.set(to, (indegree.get(to) ?? 0) - 1);
      if (indegree.get(to) === 0) queue.push(to);
    }
  }
  const fallbackLayer = Math.min(nodes.length - 1, Math.max(0, ...layers.values()) + 1);
  for (const node of nodes) if (!layers.has(node.id)) layers.set(node.id, fallbackLayer);

  const byLayer = new Map<number, Node[]>();
  for (const node of nodes) {
    const layer = layers.get(node.id)!;
    byLayer.set(layer, [...(byLayer.get(layer) ?? []), node]);
  }
  const orderedLayers = [...byLayer.keys()].sort((a, b) => a - b);
  const count = orderedLayers.length;
  const positions = new Map<string, { x: number; y: number }>();
  for (const [level, layer] of orderedLayers.entries()) {
    const row = byLayer.get(layer)!;
    const y = count === 1 ? 500 : Math.round(Y_MIN + (Y_MAX - Y_MIN) * level / (count - 1));
    for (const [index, node] of row.entries()) {
      const x = row.length === 1 ? 500 : Math.round(X_MIN + (X_MAX - X_MIN) * index / (row.length - 1));
      positions.set(node.id, { x, y });
    }
  }
  return { ...payload, nodes: nodes.map((node) => ({ ...node, ...positions.get(node.id)! })) };
}
