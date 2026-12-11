import { createMemo, For, Show } from "solid-js";
import type { PublishedStudyGuide } from "../../../lib/api/modules/study-guide-publications.api";

type Node = PublishedStudyGuide["curriculum"][number];
type Props = {
  curriculum: readonly Node[];
  selected?: string;
  completed?: readonly string[];
} & (
  { lessonHref: (id: string) => string; busy?: never; onSelect?: never } |
  { lessonHref?: never; busy: boolean; onSelect: (id: string) => void }
);

const entryClass = "block w-full wrap-anywhere rounded-control px-2 py-1.5 text-left text-sm hover:bg-surface-muted aria-[current]:bg-brand-soft aria-[current]:font-semibold";

export function PublicationCurriculum(props: Props) {
  const children = createMemo(() => {
    const grouped = new Map<string | null, Node[]>();
    for (const node of props.curriculum) {
      const siblings = grouped.get(node.parentId) ?? [];
      siblings.push(node);
      grouped.set(node.parentId, siblings);
    }
    return grouped;
  });

  const ancestors = createMemo(() => {
    const parents = new Map(props.curriculum.map((node) => [node.id, node.parentId]));
    const expanded = new Set<string>();
    let id = parents.get(props.selected ?? "");
    while (id && !expanded.has(id)) {
      expanded.add(id);
      id = parents.get(id);
    }
    return expanded;
  });

  const completed = createMemo(() => new Set(props.completed));

  function Entry(entry: { node: Node; section?: boolean }) {
    const name = () => entry.section ? `Read section: ${entry.node.title}` : undefined;
    const text = () => entry.section ? "Read section" : entry.node.title;
    return (
      <Show when={props.lessonHref} fallback={
        <button type="button" aria-current={props.selected === entry.node.id ? "true" : undefined}
          disabled={props.busy} onClick={() => props.onSelect?.(entry.node.id)}
          class={entryClass} aria-label={name()}>{text()}</button>
      }>
        {(href) => <a class={entryClass} href={href()(entry.node.id)} aria-label={name()}
          aria-current={props.selected === entry.node.id ? "step" : undefined}>
          {text()}
          <Show when={completed().has(entry.node.id)}><span class="ml-2 text-xs text-muted">Completed</span></Show>
        </a>}
      </Show>
    );
  }

  function Branch(branch: { parent: string | null; depth: number }) {
    return (
      <ul class="space-y-2">
        <For each={children().get(branch.parent)}>{(node) => (
          <li>
            <Show when={children().has(node.id)} fallback={<Entry node={node} />}>
              <details open={ancestors().has(node.id) || props.selected === node.id}>
                <summary class="cursor-pointer wrap-anywhere rounded-control px-2 py-1.5 text-sm font-medium hover:bg-surface-muted">{node.title}</summary>
                <div class={branch.depth < 5 ? "ml-2 border-l border-line pl-2" : "border-l border-line"}>
                  <Entry node={node} section />
                  <Branch parent={node.id} depth={branch.depth + 1} />
                </div>
              </details>
            </Show>
          </li>
        )}</For>
      </ul>
    );
  }

  return (
    <nav class="min-w-0 rounded-panel border border-line bg-surface p-4"
      aria-label={props.lessonHref ? "Guide curriculum" : "Preview curriculum"}>
      <h2 class="mb-3 font-semibold">Curriculum</h2>
      <Branch parent={null} depth={0} />
    </nav>
  );
}
