import { For, Show, createMemo } from "solid-js";
import type { TopicProgress } from "../../lib/api/modules/progress.api";
import { topUnfinishedTopics, unfinishedTopicHref } from "../../lib/dashboard/practice-insights";
import { paths } from "../../router";
import { ProgressBar } from "../ui/ProgressBar";

export function DashboardPracticeInsights(props: { topics: readonly TopicProgress[] }) {
  const focus = createMemo(() => topUnfinishedTopics(props.topics));
  const hasUnfinished = () => props.topics.some((topic) => topic.unsolved > 0);

  return (
    <section aria-labelledby="dashboard-practice-insights" class="min-w-0 space-y-3">
      <div>
        <h3 id="dashboard-practice-insights" class="text-section font-semibold">Topics with remaining problems</h3>
        <p class="mt-1 text-sm text-muted">Ranked by unsolved problems in your saved library, not by skill or mastery.</p>
      </div>
      <Show when={focus().length > 0} fallback={
        <div class="rounded-panel border border-line bg-surface px-5 py-5">
          <p class="text-sm text-muted">{props.topics.length === 0 ? "No topics yet. Add topics to organize your practice." : hasUnfinished() ? "No topic results available." : "No unfinished problems in your tagged topics."}</p>
          <a class="mt-2 inline-block text-sm font-medium text-brand hover:underline" href={paths.app.topics()}>Manage topics</a>
        </div>
      }>
        <ul class="divide-y divide-line rounded-panel border border-line bg-surface">
          <For each={focus()}>
            {(topic) => (
              <li class="space-y-2 px-4 py-3 sm:px-5">
                <div class="flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <span class="min-w-0 break-words text-sm font-semibold text-ink">{topic.name}</span>
                  <span class="shrink-0 text-sm font-medium tabular-nums text-ink">{topic.unsolved} remaining</span>
                </div>
                <ProgressBar value={topic.percentComplete} label={`${topic.name}: ${topic.percentComplete}% of saved problems solved`} />
                <div class="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <span class="tabular-nums">{topic.solved} of {topic.total} solved</span>
                  <a class="font-medium text-brand underline-offset-2 hover:underline" href={unfinishedTopicHref(topic.id)} aria-label={`Practice remaining ${topic.name} problems`}>Practice remaining →</a>
                </div>
              </li>
            )}
          </For>
        </ul>
        <Show when={props.topics.filter((topic) => topic.unsolved > 0).length > focus().length}>
          <p class="text-xs text-muted">Showing the {focus().length} topics with the most unfinished problems.</p>
        </Show>
      </Show>
      <a class="inline-block text-sm font-medium text-brand hover:underline" href={paths.app.topics()}>Explore all topics →</a>
    </section>
  );
}
