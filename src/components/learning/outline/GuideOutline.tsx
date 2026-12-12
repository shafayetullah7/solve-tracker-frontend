import { IconCheck, IconChevronDown, IconChevronRight, IconCircle } from "../../../icons";
import { createEffect, createMemo, createSignal, For, Show, untrack } from "solid-js";
import type { NodeResponse } from "../../../lib/api/modules/learning-guides.api";
import { learningEditPath, learningStudyPath } from "../../../lib/learning/paths";
import { searchOutline } from "../../../lib/learning/outline-search";
import { ancestorIds, sectionProgress, type SectionProgress } from "../../../lib/learning/outline-progress";
import { hasOpenProblems } from "../../../lib/learning/problem-resolution";

export type GuideOutlineProps = {
  guideId: string;
  nodes: readonly NodeResponse[];
  currentNodeId?: string;
  onSelect?: (nodeId: string) => void;
  onNavigate?: (event: MouseEvent) => void;
  showActions?: boolean;
  searchable?: boolean;
  /** Reuse a parent reader's subtree rollup instead of computing it twice. */
  progressByNode?: Map<string, SectionProgress>;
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
      <span class="min-w-0 flex-1 break-words leading-snug [overflow-wrap:anywhere]">{props.node.title}</span>
      <Show when={!props.node.completed && hasOpenProblems(props.node)}>
        <span class="shrink-0 text-xs text-muted" title="Practice problems on this step">Practice</span>
      </Show>
      <Show when={props.node.draft}>
        <span class="shrink-0 rounded-full bg-warning-soft px-2 text-xs font-medium text-ink" title="Hidden from readers of the public guide">Draft</span>
      </Show>
      <Show when={!props.node.required}>
        <span class="shrink-0 text-xs text-muted">Optional</span>
      </Show>
      <Show when={props.node.completed}>
        <span class="shrink-0 text-xs font-medium text-success">Done</span>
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
  searching: boolean;
  progress: () => Map<string, SectionProgress>;
};

function OutlineLevel(props: LevelProps) {
  const items = () => props.index().get(props.parentId) ?? [];
  return (
    <Show when={items().length > 0}>
      <ul class={["space-y-0.5", props.depth > 0 && "border-l border-line"]} style={props.depth > 0 ? { "padding-left": props.depth <= 3 ? "0.75rem" : "0.25rem" } : undefined}>
        <For each={items()}>
          {(node) => {
            const branch = () => Boolean(props.index().get(node.id)?.length);
            const expanded = () => props.isExpanded(node.id, props.depth);
            const selected = () => props.currentNodeId === node.id;
            const summary = () => props.progress().get(node.id) ?? { completed: 0, total: 0 };
            const percentage = () => summary().total ? Math.round((100 * summary().completed) / summary().total) : 0;
            const status = () => node.completed ? "Completed" : !node.required ? "Optional step" : "Not completed";
            return (
              <li class="min-w-0">
                <div data-current={selected() ? "true" : undefined} class={["outline-row flex min-w-0 items-center gap-1 rounded-control px-1 hover:bg-surface-muted", selected() && "bg-brand-soft text-brand ring-1 ring-inset ring-brand"]}>
                  <Show when={branch()} fallback={<span class="w-8 shrink-0 text-center text-xs text-muted" aria-hidden="true">·</span>}>
                    <button type="button" class="flex min-h-11 w-8 shrink-0 items-center justify-center rounded-control text-muted hover:text-brand" disabled={props.searching} aria-expanded={expanded() ? "true" : "false"} aria-label={`${expanded() ? "Collapse" : "Expand"} ${node.title}`} onClick={() => props.toggle(node.id, props.depth)}>
                      <span aria-hidden="true">{expanded() ? <IconChevronDown class="size-4" /> : <IconChevronRight class="size-4" />}</span>
                    </button>
                  </Show>
                  <Show when={props.onSelect} fallback={
                    <a href={learningStudyPath(props.guideId, node.id)} class="flex min-h-11 min-w-0 flex-1 items-center py-2 pr-2 text-sm font-medium hover:text-brand" aria-current={selected() ? "page" : undefined}>
                      <OutlineTitle node={node} />
                    </a>
                  }>
                    <button type="button" class="flex min-h-11 min-w-0 flex-1 items-center py-2 pr-2 text-left text-sm font-medium hover:text-brand" aria-pressed={selected() ? "true" : "false"} onClick={() => props.onSelect?.(node.id)}>
                      <OutlineTitle node={node} />
                    </button>
                  </Show>
                  <Show when={branch()} fallback={
                    <span class="flex shrink-0 items-center pr-2" title={status()} aria-label={status()}>
                      <span aria-hidden="true" class={node.completed ? "text-success" : "text-muted"}>{node.completed ? <IconCheck class="size-4" /> : <IconCircle class="size-4" />}</span>
                    </span>
                  }>
                    <span class="flex w-14 shrink-0 flex-col items-end gap-1 pr-2 sm:w-16" aria-label={summary().total ? `${summary().completed} of ${summary().total} required steps completed` : "No required steps"}>
                      <span class="text-xs tabular-nums text-muted" title={node.completed ? "This section step is completed" : "This section step is not completed"}>{summary().total ? `${summary().completed}/${summary().total}` : "Optional"}</span>
                      <Show when={summary().total > 0}>
                        <span class="h-1 w-full overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-valuenow={summary().completed} aria-valuemin={0} aria-valuemax={summary().total} aria-label={`${node.title} completion`}>
                          <span class="block h-full rounded-full bg-brand" style={{ width: `${percentage()}%` }} />
                        </span>
                      </Show>
                    </span>
                  </Show>
                </div>
                <Show when={selected() && props.onSelect && props.showActions}>
                  <div class="flex flex-wrap gap-3 pl-10 pb-2 text-xs font-medium text-brand">
                    <a class="hover:underline" href={learningStudyPath(props.guideId, node.id)} onClick={props.onNavigate}>Study</a>
                    <a class="hover:underline" href={learningEditPath(props.guideId, node.id)} onClick={props.onNavigate}>Content</a>
                  </div>
                </Show>
                <Show when={branch() && expanded()}>
                  <OutlineLevel guideId={props.guideId} nodes={props.nodes} index={props.index} parentId={node.id} depth={props.depth + 1} currentNodeId={props.currentNodeId} onSelect={props.onSelect} onNavigate={props.onNavigate} showActions={props.showActions} searching={props.searching} progress={props.progress} isExpanded={props.isExpanded} toggle={props.toggle} />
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
  const [query, setQuery] = createSignal("");
  const searching = () => query().trim().length > 0;
  const result = createMemo(() => searchOutline(props.nodes, query()));
  const index = createMemo(() => indexNodes(result().nodes));
  const computedProgress = createMemo(() => sectionProgress(props.nodes));
  const progress = () => props.progressByNode ?? computedProgress();
  const [overrides, setOverrides] = createSignal<Map<string, boolean>>(new Map());
  // Global expand/collapse needs one flag rather than allocating overrides
  // for every node in a potentially 500+ step curriculum.
  const [allExpanded, setAllExpanded] = createSignal<boolean | null>(null);

  createEffect(() => props.guideId, () => { setOverrides(new Map()); setAllExpanded(null); setQuery(""); });
  createEffect(
    () => [props.guideId, props.currentNodeId, untrack(() => props.nodes)] as const,
    ([, id, nodes]) => {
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
  function locateCurrent() {
    const id = props.currentNodeId;
    if (!id || !props.nodes.some((node) => node.id === id)) return;
    setQuery("");
    setOverrides((old) => {
      const next = new Map(old);
      for (const ancestor of ancestorIds(props.nodes, id)) next.set(ancestor, true);
      return next;
    });
    // Applied after Solid commits the newly expanded branch.
    queueMicrotask(() => {
      const target = document.querySelector('[data-current="true"]');
      if (target && typeof target.scrollIntoView === "function") target.scrollIntoView({ block: "center", behavior: "smooth" });
    });
  }
  const isExpanded = (id: string, depth: number) =>
    searching() || (overrides().get(id) ?? allExpanded() ?? (depth === 0));
  function toggle(id: string, depth: number) {
    if (searching()) return;
    const expanded = isExpanded(id, depth);
    setOverrides((old) => new Map(old).set(id, !expanded));
  }

  return (
    <Show when={props.nodes.length > 0} fallback={<p class="text-sm text-muted">No steps yet. Add a root step to start.</p>}>
      <Show when={props.searchable}>
        <div class="mb-3 space-y-2">
          <label class="block text-xs font-medium text-muted">Find a step
            <input type="search" class="ui-field mt-1 w-full" placeholder="Search curriculum…" value={query()} onInput={(event) => setQuery(event.currentTarget.value)} />
          </label>
          <Show when={searching()}><div class="flex items-center justify-between gap-2"><p class="text-xs text-muted" role="status">{result().matches} matching steps</p><button class="text-xs font-medium text-brand hover:underline" type="button" onClick={() => setQuery("")}>Clear search</button></div></Show>
        </div>
      </Show>
      <Show when={!searching()}>
      <div class="mb-2 flex flex-wrap justify-end gap-x-3 gap-y-1 text-xs font-medium text-muted">
        <Show when={props.currentNodeId && props.nodes.some((node) => node.id === props.currentNodeId)}><button type="button" class="hover:text-brand" aria-label="Locate current step" title="Locate current step" onClick={locateCurrent}>Current step</button></Show>
        <button type="button" class="hover:text-brand" onClick={() => { setOverrides(new Map()); setAllExpanded(true); }}>Expand all</button>
        <button type="button" class="hover:text-brand" onClick={() => { setOverrides(new Map()); setAllExpanded(false); }}>Collapse all</button>
      </div>
      </Show>
      <Show when={searching() && result().matches === 0}><p class="py-4 text-center text-sm text-muted">No steps match your search.</p></Show>
      <OutlineLevel guideId={props.guideId} nodes={result().nodes} index={index} parentId={null} depth={0} currentNodeId={props.currentNodeId} onSelect={props.onSelect} onNavigate={props.onNavigate} showActions={props.showActions} searching={searching()} progress={progress} isExpanded={isExpanded} toggle={toggle} />
    </Show>
  );
}
