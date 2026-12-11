/** A step is hidden from public readers when it or any ancestor is a draft. */
export function isHiddenFromReaders(
  nodes: readonly { id: string; parentId: string | null; draft: boolean }[],
  nodeId: string,
): boolean {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const seen = new Set<string>();
  let node = byId.get(nodeId);
  while (node && !seen.has(node.id)) {
    if (node.draft) return true;
    seen.add(node.id);
    node = node.parentId ? byId.get(node.parentId) : undefined;
  }
  return false;
}
