import { createEffect, createMemo, createSignal, For, Show } from "solid-js";
import type { NodeResponse } from "../../../lib/api/modules/learning-guides.api";
import { learningEditPath, learningStudyPath } from "../../../lib/learning/paths";
import { hasOpenProblems } from "../../../lib/learning/problem-resolution";

export type GuideOutlineProps = {
  guideId: string;
  nodes: readonly NodeResponse[];
  currentNodeId?: string;
  onSelect?: (nodeId: string) => void;
  showActions?: boolean;
};

type OutlineIndex = Map<string | null, NodeResponse[]>;

function indexNodes(nodes: readonly NodeResponse[]): OutlineIndex {
  const result: OutlineIndex = new Map();
  for (const node of nodes) {
    const siblings = result.get(node.parentId) ?? [];
    siblings.push(node);
    result.set(node.parentId, siblings);
  }
  for (const siblings of result.values()) siblings.sort((a, b) => a.position - b.position);
  return result;
}

function OutlineTitle(props: { node: NodeResponse }) {
  return (
    <span class="flex min-w-0 flex-1 items-start gap-2">
      <span class="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{props.node.title}</span>
      <Show when={props.node.completed}>
        <span class="shrink-0 text-success" aria-label="completed">✓</span>
      </Show>
      <Show when={!props.node.completed && hasOpenProblems(props.node)}>
        <span class="shrink-0 text-xs text-muted" title="Practice problems on this step">Practice</span>
      </Show>
      <Show when={!props.node.required}>
        <span class="shrink-0 text-xs text-muted">Optional</span>
      </Show>
    </span>
  );
}

type LevelProps = GuideOutlineProps & {
  index: () => OutlineIndex;
  parentId: string | null;
  depth: number;
  isExpanded: (id: string, depth: number) => boolean;
  toggle: (id: string, depth: number) => void;
};

function OutlineLevel(props: LevelProps) {
  const items = () => props.index().get(props.parentId) ?? [];
  return (
    <Show when={items().length > 0}>
      <ul class="space-y-0.5" style={props.depth > 0 && props.depth <= 4 ? { "padding-left": "0.75rem" } : undefined}>
        <For each={items()}>
          {(node) => {
            const branch = () => Boolean(props.index().get(node.id)?.length);
            const expanded = () => props.isExpanded(node.id, props.depth);
            const selected = () => props.currentNodeId === node.id;
            return (
              <li class="min-w-0">
                <div class={["flex min-w-0 items-center gap-1 rounded-control px-1 hover:bg-surface-muted", selected() && "bg-brand-soft text-brand"]}>
                  <Show when={branch()} fallback={<span class="w-8 shrink-0 text-center text-xs text-muted" aria-hidden="true">·</span>}>
                    <button type="button" class="flex min-h-11 w-8 shrink-0 items-center justify-center rounded-control text-muted hover:text-brand" aria-expanded={expanded()} aria-label={`${expanded() ? "Collapse" : "Expand"} ${node.title}`} onClick={() => props.toggle(node.id, props.depth)}>
                      <span aria-hidden="true">{expanded() ? "▾" : "▸"}</span>
                    </button>
                  </Show>
                  <Show when={props.onSelect} fallback={
                    <a href={learningStudyPath(props.guideId, node.id)} class="flex min-h-11 min-w-0 flex-1 items-center py-2 pr-2 text-sm font-medium hover:text-brand" aria-current={selected() ? "page" : undefined}>
                      <OutlineTitle node={node} />
                    </a>
                  }>
                    <button type="button" class="flex min-h-11 min-w-0 flex-1 items-center py-2 pr-2 text-left text-sm font-medium hover:text-brand" aria-pressed={selected()} onClick={() => props.onSelect?.(node.id)}>
                      <OutlineTitle node={node} />
                    </button>
                  </Show>
                </div>
                <Show when={selected() && props.onSelect && props.showActions}>
                  <div class="flex flex-wrap gap-3 pl-10 pb-2 text-xs font-medium text-brand">
                    <a class="hover:underline" href={learningStudyPath(props.guideId, node.id)}>Study</a>
                    <a class="hover:underline" href={learningEditPath(props.guideId, node.id)}>Content</a>
                  </div>
                </Show>
                <Show when={branch() && expanded()}>
                  <OutlineLevel guideId={props.guideId} nodes={props.nodes} index={props.index} parentId={node.id} depth={props.depth + 1} currentNodeId={props.currentNodeId} onSelect={props.onSelect} showActions={props.showActions} isExpanded={props.isExpanded} toggle={props.toggle} />
                </Show>
              </li>
            );
          }}
        </For>
      </ul>
    </Show>
  );
}

export function GuideOutline(props: GuideOutlineProps) {
  const index = createMemo(() => indexNodes(props.nodes));
  const [overrides, setOverrides] = createSignal<Map<string, boolean>>(new Map());

  createEffect(() => props.guideId, () => { setOverrides(new Map()); });
  createEffect(
    () => [props.currentNodeId, props.nodes] as const,
    ([id, nodes]) => {
      if (!id) return;
      const byId = new Map(nodes.map((node) => [node.id, node]));
      const seen = new Set<string>();
      let parent = byId.get(id)?.parentId;
      const path: string[] = [];
      while (parent && !seen.has(parent)) {
        seen.add(parent);
        path.push(parent);
        parent = byId.get(parent)?.parentId;
      }
      setOverrides((old) => {
        const next = new Map(old);
        for (const ancestor of path) next.set(ancestor, true);
        return next;
      });
    },
  );
  const isExpanded = (id: string, depth: number) => overrides().get(id) ?? depth === 0;
  function toggle(id: string, depth: number) {
    const expanded = isExpanded(id, depth);
    setOverrides((old) => new Map(old).set(id, !expanded));
  }

  return (
    <Show when={props.nodes.length > 0} fallback={<p class="text-sm text-muted">No steps yet. Add a root step to start.</p>}>
      <div class="mb-2 flex flex-wrap justify-end gap-3 text-xs font-medium text-muted">
        <button type="button" class="hover:text-brand" onClick={() => setOverrides(new Map(props.nodes.map((node) => [node.id, true])))}>Expand all</button>
        <button type="button" class="hover:text-brand" onClick={() => setOverrides(new Map(props.nodes.map((node) => [node.id, false])))}>Collapse all</button>
      </div>
      <OutlineLevel guideId={props.guideId} nodes={props.nodes} index={index} parentId={null} depth={0} currentNodeId={props.currentNodeId} onSelect={props.onSelect} showActions={props.showActions} isExpanded={isExpanded} toggle={toggle} />
    </Show>
  );
}
