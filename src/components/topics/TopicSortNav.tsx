import { For } from "solid-js";
import type { DashboardTopicSortMode } from "../../lib/dashboard/sort-dashboard-topics";

export const TOPIC_SORT_OPTIONS: { id: DashboardTopicSortMode; label: string }[] = [
  { id: "default", label: "A–Z" },
  { id: "mostIncomplete", label: "Least done" },
  { id: "mostRemaining", label: "Most left" },
];

export type TopicSortNavProps = {
  value: DashboardTopicSortMode;
  onChange: (mode: DashboardTopicSortMode) => void;
  ariaLabel?: string;
};

/** Local sort preference, not page navigation or a tablist. */
export function TopicSortNav(props: TopicSortNavProps) {
  return (
    <div class="flex max-w-full flex-wrap items-center gap-2">
    <span class="text-label text-muted" aria-hidden="true">Sort</span>
    <div
      role="group"
      aria-label={props.ariaLabel ?? "Sort topics"}
      class="inline-flex max-w-full flex-wrap items-center gap-1 rounded-control border border-line-soft bg-surface-muted/40 p-1"
    >
      <For each={TOPIC_SORT_OPTIONS}>
        {(option) => (
          <button
            type="button"
            class={[
              "min-h-10 rounded-control px-3 py-1.5 text-label font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none",
              props.value === option.id
                ? "bg-surface text-brand shadow-sm ring-1 ring-inset ring-line-soft"
                : "text-muted hover:bg-surface hover:text-ink",
            ]}
            aria-pressed={props.value === option.id ? "true" : "false"}
            onClick={() => props.onChange(option.id)}
          >
            {option.label}
          </button>
        )}
      </For>
    </div>
    </div>
  );
}
