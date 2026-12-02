import type { DiagramPayload } from "../../components/learning/blocks/DiagramPreview";

type Edge = DiagramPayload["edges"][number];

export function canUseDiagramConnection(payload: DiagramPayload, from: string, to: string, except = -1) {
  return from !== to && payload.nodes.some((n) => n.id === from) &&
    payload.nodes.some((n) => n.id === to) &&
    !payload.edges.some((edge, i) => i !== except && edge.from === from && edge.to === to);
}

export function nextUnusedConnection(payload: DiagramPayload): Edge | undefined {
  if (payload.edges.length >= 80) return;
  for (const from of payload.nodes) {
    for (const to of payload.nodes) {
      if (canUseDiagramConnection(payload, from.id, to.id)) return { from: from.id, to: to.id };
    }
  }
}

export function changeConnection(
  payload: DiagramPayload,
  index: number,
  field: "from" | "to",
  id: string,
): DiagramPayload {
  const current = payload.edges[index];
  if (!current) return payload;
  const changed = { ...current, [field]: id };
  if (!canUseDiagramConnection(payload, changed.from, changed.to, index)) return payload;
  return {
    ...payload,
    edges: payload.edges.map((edge, i) => i === index ? changed : edge),
  };
}

export function diagramCrowdingCount(payload: DiagramPayload): number {
  let crowded = 0;
  for (let i = 0; i < payload.nodes.length; i++) {
    for (let j = i + 1; j < payload.nodes.length; j++) {
      const a = payload.nodes[i]!;
      const b = payload.nodes[j]!;
      // Conservative visual overlap threshold; decisions occupy more height.
      const separationY = a.shape === "decision" || b.shape === "decision" ? 140 : 78;
      if (Math.abs(a.x - b.x) < 185 && Math.abs(a.y - b.y) < separationY) crowded++;
    }
  }
  return crowded;
}
