import type { ImportPreviewResponse } from "../api/modules/learning-portability.api";

export type ImportFormat = "markdown" | "json";
export type ReviewedImport = { source: string; format: ImportFormat; response: ImportPreviewResponse; operationId: string };

export function matchingImportPreview(row: ReviewedImport | undefined, source: string, format: ImportFormat, now: number) {
  return row && row.source === source && row.format === format && Date.parse(row.response.expiresAt) > now ? row : undefined;
}

export function previewRows(nodes: ImportPreviewResponse["guidePreview"]["nodes"]) {
  const byKey = new Map(nodes.map((node) => [node.localKey, node]));
  const children = new Map<string | null, typeof nodes>();
  for (const node of nodes) {
    const parent = node.parentLocalKey && byKey.has(node.parentLocalKey) ? node.parentLocalKey : null;
    const siblings = children.get(parent) ?? [];
    siblings.push(node);
    children.set(parent, siblings);
  }
  const visited = new Set<string>();
  const rows: { node: (typeof nodes)[number]; depth: number }[] = [];
  const stack = (children.get(null) ?? []).slice().reverse().map((node) => ({ node, depth: 0 }));
  while (stack.length) {
    const row = stack.pop()!;
    if (visited.has(row.node.localKey)) continue;
    visited.add(row.node.localKey);
    rows.push(row);
    for (const child of (children.get(row.node.localKey) ?? []).slice().reverse()) stack.push({ node: child, depth: row.depth + 1 });
  }
  return { rows, valid: visited.size === nodes.length && byKey.size === nodes.length && nodes.every((node) => node.parentLocalKey === null || byKey.has(node.parentLocalKey)) };
}
