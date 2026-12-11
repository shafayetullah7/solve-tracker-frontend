import { createMemo, For, Show } from "solid-js";
import type { PublicCurriculumNode } from "../../../lib/api/modules/public-learning.api";
import { ancestorIds, childrenByParent } from "../../../lib/learning/public-curriculum";

type Props = {
  curriculum: readonly PublicCurriculumNode[];
  selected?: string;
  lessonHref: (lessonId: string) => string;
  /** Called after a lesson link is followed, e.g. to close the mobile drawer. */
  onNavigate?: () => void;
};

const linkClass =
  "block min-h-11 w-full rounded-control px-3 py-2.5 text-left text-label wrap-anywhere text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-[current]:bg-brand-soft aria-[current]:font-semibold";

/**
 * Collapsible guide contents. Sections open around the current lesson, and
 * headings without content of their own only group their children.
 */
export function PublicCurriculum(props: Props) {
  const children = createMemo(() => childrenByParent(props.curriculum));
  const expanded = createMemo(() => new Set(props.selected ? ancestorIds(props.curriculum, props.selected) : []));

  function Lesson(entry: { node: PublicCurriculumNode; label?: string }) {
    return (
      <a class={linkClass} href={props.lessonHref(entry.node.id)}
        aria-current={props.selected === entry.node.id ? "page" : undefined}
        onClick={() => props.onNavigate?.()}>
        {entry.label ?? entry.node.title}
      </a>
    );
  }

  function Branch(branch: { parent: string | null; depth: number }) {
    return (
      <ul class="space-y-1">
        <For each={children().get(branch.parent)}>{(node) => (
          <li>
            <Show when={children().has(node.id)} fallback={<Lesson node={node} />}>
              <details open={expanded().has(node.id) || props.selected === node.id || branch.depth === 0 && props.curriculum.length <= 12}>
                <summary class="flex min-h-11 cursor-pointer items-center rounded-control px-3 py-2 text-label font-semibold wrap-anywhere hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                  {node.title}
                </summary>
                <div class={["mt-1 border-l border-line", branch.depth < 4 ? "ml-3 pl-2" : "pl-1"]}>
                  <Show when={node.hasContent}><Lesson node={node} label="Introduction" /></Show>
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
    <nav aria-label="Guide contents" class="min-w-0">
      <Branch parent={null} depth={0} />
    </nav>
  );
}
