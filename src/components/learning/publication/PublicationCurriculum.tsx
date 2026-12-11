import { createMemo, For, Show } from "solid-js";
import type { PublishedStudyGuide } from "../../../lib/api/modules/study-guide-publications.api";

type Node = PublishedStudyGuide["curriculum"][number];
type Props = {
  curriculum: readonly Node[];
  selected?: string;
  busy: boolean;
  onSelect: (id: string) => void;
};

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

  function Branch(propsBranch: { parent: string | null; depth: number }) {
    return (
      <ul class="space-y-2">
        <For each={children().get(propsBranch.parent)}>{(node) => {
          const select = () => (
            <button type="button" aria-current={props.selected === node.id ? "true" : undefined}
              disabled={props.busy} onClick={() => props.onSelect(node.id)}
              class="block w-full break-words rounded-control px-2 py-1.5 text-left text-sm hover:bg-surface-muted aria-[current=true]:bg-brand-soft aria-[current=true]:font-semibold">
              {node.title}
            </button>
          );
          return (
            <li>
              <Show when={children().has(node.id)} fallback={select()}>
                <details>
                  <summary class="cursor-pointer break-words rounded-control px-2 py-1.5 text-sm font-medium hover:bg-surface-muted">{node.title}</summary>
                  <div class={propsBranch.depth < 5 ? "ml-2 border-l border-line pl-2" : "border-l border-line"}>
                    <button type="button" aria-current={props.selected === node.id ? "true" : undefined}
                      disabled={props.busy} onClick={() => props.onSelect(node.id)}
                      class="rounded-control px-2 py-1.5 text-sm text-brand hover:underline"
                      aria-label={`Read section: ${node.title}`}>Read section</button>
                    <Branch parent={node.id} depth={propsBranch.depth + 1} />
                  </div>
                </details>
              </Show>
            </li>
          );
        }}</For>
      </ul>
    );
  }

  return (
    <nav class="min-w-0 rounded-panel border border-line bg-surface p-4" aria-label="Preview curriculum">
      <h2 class="mb-3 font-semibold">Curriculum</h2>
      <Branch parent={null} depth={0} />
    </nav>
  );
}
