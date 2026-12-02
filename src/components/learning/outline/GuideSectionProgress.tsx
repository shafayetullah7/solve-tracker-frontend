import { For, Show, createMemo } from "solid-js";
import type { NodeResponse } from "../../../lib/api/modules/learning-guides.api";
import { sectionProgress } from "../../../lib/learning/outline-progress";
import { learningStudyPath } from "../../../lib/learning/paths";

export function GuideSectionProgress(props: { guideId: string; nodes: readonly NodeResponse[] }) {
  const sections = createMemo(() => {
    const ids = new Set(props.nodes.map((node) => node.id));
    const summaries = sectionProgress(props.nodes);
    return props.nodes
      .filter((node) => !node.parentId || !ids.has(node.parentId))
      .sort((a, b) => a.position - b.position)
      .map((node) => ({ node, summary: summaries.get(node.id) ?? { completed: 0, total: 0 } }));
  });

  return (
    <section aria-labelledby="guide-sections-heading" class="rounded-panel border border-line bg-surface p-5">
      <h2 id="guide-sections-heading" class="text-base font-semibold">Progress by section</h2>
      <p class="mt-1 text-xs text-muted">Required steps in each top-level section, including nested steps.</p>
      <Show when={sections().length > 0} fallback={<p class="mt-3 text-sm text-muted">Add a root step to organize your curriculum.</p>}>
        <ul class="mt-4 space-y-4">
          <For each={sections()}>
            {({ node, summary }) => (
              <li class="min-w-0 space-y-2">
                <div class="flex flex-wrap items-baseline justify-between gap-2">
                  <a class="min-w-0 break-words text-sm font-medium text-ink hover:text-brand hover:underline" href={learningStudyPath(props.guideId, node.id)}>{node.title}</a>
                  <span class="shrink-0 text-xs tabular-nums text-muted">{summary.total > 0 ? `${summary.completed} / ${summary.total}` : "Optional only"}</span>
                </div>
                <Show when={summary.total > 0}>
                  <div role="progressbar" aria-label={`${node.title} required steps`} aria-valuemin={0} aria-valuemax={summary.total} aria-valuenow={summary.completed} class="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted">
                    <span class="block h-full rounded-full bg-brand" style={{ width: `${Math.round(summary.completed / summary.total * 100)}%` }} />
                  </div>
                </Show>
              </li>
            )}
          </For>
        </ul>
      </Show>
    </section>
  );
}
