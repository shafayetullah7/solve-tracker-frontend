import type { NodeResponse } from "../api/modules/learning-guides.api";

export type SectionProgress = { completed: number; total: number };

/** Aggregate required steps in each subtree, including a required parent itself. */
export function sectionProgress(nodes: readonly NodeResponse[]): Map<string, SectionProgress> {
  const children = new Map<string, string[]>();
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    if (!node.parentId || !byId.has(node.parentId)) continue;
    const siblings = children.get(node.parentId) ?? [];
    siblings.push(node.id);
    children.set(node.parentId, siblings);
  }
  const progress = new Map<string, SectionProgress>();
  const visiting = new Set<string>();
  function count(id: string): SectionProgress {
    const cached = progress.get(id);
    if (cached) return cached;
    const node = byId.get(id);
    if (!node || visiting.has(id)) return { completed: 0, total: 0 };
    visiting.add(id);
    const total: SectionProgress = { completed: node.required && node.completed ? 1 : 0, total: node.required ? 1 : 0 };
    for (const child of children.get(id) ?? []) {
      const summary = count(child);
      total.completed += summary.completed;
      total.total += summary.total;
    }
    visiting.delete(id);
    progress.set(id, total);
    return total;
  }
  for (const node of nodes) count(node.id);
  return progress;
}

/** Return parent IDs from outermost to innermost, without following corrupt cycles. */
export function ancestorIds(nodes: readonly NodeResponse[], id: string): string[] {
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const seen = new Set<string>([id]);
  const path: string[] = [];
  let parentId = byId.get(id)?.parentId;
  while (parentId && !seen.has(parentId) && byId.has(parentId)) {
    seen.add(parentId);
    path.unshift(parentId);
    parentId = byId.get(parentId)?.parentId;
  }
  return path;
}
