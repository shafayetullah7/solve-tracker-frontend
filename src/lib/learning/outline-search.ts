type SearchNode = { id: string; parentId: string | null; title: string };

export function searchOutline<T extends SearchNode>(nodes: readonly T[], query: string) {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return { nodes, matches: 0 };
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const included = new Set<string>();
  let matches = 0;
  for (const node of nodes) {
    if (!node.title.toLocaleLowerCase().includes(term)) continue;
    matches++;
    let current: SearchNode | undefined = node;
    while (current && !included.has(current.id)) {
      included.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
  }
  return { nodes: nodes.filter((node) => included.has(node.id)), matches };
}
