import type { NodeResponse, TreeResponse } from "../api/modules/learning-guides.api";

function unchanged(a: NodeResponse, b: NodeResponse): boolean {
  return a.id === b.id &&
    a.parentId === b.parentId &&
    a.title === b.title &&
    a.position === b.position &&
    a.required === b.required &&
    a.completed === b.completed &&
    a.completionMode === b.completionMode &&
    a.contentRevision === b.contentRevision &&
    a.requirementRevision === b.requirementRevision;
}

/** Reuse unchanged node identities so <For> preserves curriculum rows on progress refresh. */
export function reconcileStudyTree(previous: TreeResponse | undefined, incoming: TreeResponse): TreeResponse {
  if (!previous) return incoming;
  const byId = new Map(previous.nodes.map((node) => [node.id, node]));
  return {
    ...incoming,
    nodes: incoming.nodes.map((node) => {
      const old = byId.get(node.id);
      return old && unchanged(old, node) ? old : node;
    }),
  };
}
