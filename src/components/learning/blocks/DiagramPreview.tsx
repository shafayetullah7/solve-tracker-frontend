import { For, createMemo, createUniqueId } from "solid-js";
import { diagramEdgeEndpoints } from "../../../lib/learning/diagram-geometry";
import { diagramLabelLines } from "../../../lib/learning/diagram-labels";

/** Constrained graph data: never accept SVG markup, HTML or user-authored scripts. */
export type DiagramPayload = {
  title: string;
  nodes: { id: string; label: string; shape: "box" | "decision" | "terminal"; x: number; y: number }[];
  edges: { from: string; to: string; label?: string }[];
};

const WIDTH = 180;
const HEIGHT = 76;
const validId = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/;

export function isDiagramPayload(value: unknown): value is DiagramPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  if (Object.keys(p).some((k) => !["title", "nodes", "edges"].includes(k)) ||
    typeof p.title !== "string" || !p.title.trim() || p.title.length > 160 ||
    !Array.isArray(p.nodes) || p.nodes.length < 1 || p.nodes.length > 40 ||
    !Array.isArray(p.edges) || p.edges.length > 80) return false;
  const ids = new Set<string>();
  for (const item of p.nodes) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const n = item as Record<string, unknown>;
    if (Object.keys(n).some((k) => !["id", "label", "shape", "x", "y"].includes(k)) ||
      typeof n.id !== "string" || !validId.test(n.id) || ids.has(n.id) ||
      typeof n.label !== "string" || !n.label.trim() || n.label.length > 80 ||
      !["box", "decision", "terminal"].includes(String(n.shape)) ||
      typeof n.x !== "number" || typeof n.y !== "number" ||
      !Number.isInteger(n.x) || !Number.isInteger(n.y) ||
      (n.x as number) < 60 || (n.x as number) > 940 ||
      (n.y as number) < 45 || (n.y as number) > 955) return false;
    ids.add(n.id);
  }
  for (const item of p.edges) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return false;
    const edge = item as Record<string, unknown>;
    if (Object.keys(edge).some((k) => !["from", "to", "label"].includes(k)) ||
      typeof edge.from !== "string" || typeof edge.to !== "string" ||
      !ids.has(edge.from) || !ids.has(edge.to) || edge.from === edge.to ||
      (edge.label !== undefined &&
        (typeof edge.label !== "string" || edge.label.length > 48))) return false;
  }
  return true;
}

/**
 * Data-driven SVG only. Author text is emitted via Solid text nodes; no
 * innerHTML, foreignObject, SVG parser, URLs or external resources.
 */
export function DiagramPreview(props: { payload: DiagramPayload }) {
  const markerId = createUniqueId();
  const byId = createMemo(() => new Map(props.payload.nodes.map((n) => [n.id, n])));
  return (
    <figure class="min-w-0 space-y-3 rounded-panel border border-line bg-surface-raised p-4">
      <figcaption class="font-semibold text-ink">{props.payload.title}</figcaption>
      <div class="max-w-full overflow-x-auto" tabindex="0" aria-label="Diagram visual, scroll for more">
        <svg viewBox="0 0 1000 1000" class="block h-auto min-w-[400px] w-full" aria-hidden="true">
          <defs>
            <marker id={markerId} markerWidth="10" markerHeight="10" refX="9" refY="3"
              orient="auto" markerUnits="strokeWidth">
              <path d="M0,0 L0,6 L9,3 z" fill="currentColor" />
            </marker>
          </defs>
          <For each={props.payload.edges}>{(edge) => {
            const path = createMemo(() => {
              const a = byId().get(edge.from);
              const b = byId().get(edge.to);
              return a && b ? diagramEdgeEndpoints(a, b) : null;
            });
            return <g>
              <line x1={path()?.x1} y1={path()?.y1} x2={path()?.x2} y2={path()?.y2}
                stroke="currentColor" stroke-width="2" marker-end={`url(#${markerId})`} />
              <text x={((path()?.x1 ?? 0) + (path()?.x2 ?? 0)) / 2}
                y={((path()?.y1 ?? 0) + (path()?.y2 ?? 0)) / 2 - 12}
                text-anchor="middle" font-size="18" fill="currentColor">{edge.label ?? ""}</text>
            </g>;
          }}</For>
          <For each={props.payload.nodes}>{(node) => <g>
            {node.shape === "decision" ? (
              <polygon points={`${node.x},${node.y - HEIGHT} ${node.x + WIDTH / 2},${node.y} ${node.x},${node.y + HEIGHT} ${node.x - WIDTH / 2},${node.y}`}
                fill="var(--color-surface, #ffffff)" stroke="currentColor" stroke-width="2" />
            ) : (
              <rect x={node.x - WIDTH / 2} y={node.y - HEIGHT / 2}
                width={WIDTH} height={HEIGHT} rx={node.shape === "terminal" ? 36 : 10}
                fill="var(--color-surface, #ffffff)" stroke="currentColor" stroke-width="2" />
            )}
            <text x={node.x} y={node.y} text-anchor="middle" font-size="16" fill="currentColor">
              <For each={diagramLabelLines(node.label, node.shape)}>{(line, index) =>
                <tspan x={node.x} y={node.y + (index() - (diagramLabelLines(node.label, node.shape).length - 1) / 2) * 19 + 5}>{line}</tspan>
              }</For>
            </text>
          </g>}</For>
        </svg>
      </div>
      <div class="space-y-1 text-sm text-muted">
        <p class="font-medium">Diagram text alternative</p>
        <ul class="list-disc space-y-1 pl-5">
          <For each={props.payload.nodes}>{(node) => <li>{node.label}</li>}</For>
          <For each={props.payload.edges}>{(edge) => <li>
            {byId().get(edge.from)?.label} to {byId().get(edge.to)?.label}
            {edge.label ? ` — ${edge.label}` : ""}
          </li>}</For>
        </ul>
      </div>
    </figure>
  );
}
