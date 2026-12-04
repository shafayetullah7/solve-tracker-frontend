import { Show } from "solid-js";
import type { ProgressCounts } from "../../lib/api/modules/progress.api";
import { DASHBOARD_STATS_STRIP_LABEL } from "../../lib/dashboard/activity-contract-copy";
import { overallPercentComplete } from "../../lib/problems/progress-display";
import { problemNewPath } from "../../lib/problems/paths";
import { paths } from "../../router";
import { ProgressBar } from "../ui/ProgressBar";

type DashboardStatsStripProps = {
  counts: ProgressCounts;
  platformCount: number;
  weekSolved?: number;
  weekAdded?: number;
  readOnly?: boolean;
};

function StatCell(props: { label: string; value: string; hint: string }) {
  return (
    <div class="min-w-0 bg-surface px-4 py-4 sm:px-5 sm:py-5 last:col-span-2 sm:last:col-span-1">
      <p class="text-xs font-medium tracking-wide text-muted">{props.label}</p>
      <p class="mt-2 text-3xl font-semibold leading-none tabular-nums tracking-tight text-ink sm:text-4xl">{props.value}</p>
      <p class="mt-2 text-xs leading-relaxed text-muted">{props.hint}</p>
    </div>
  );
}

export function DashboardStatsStrip(props: DashboardStatsStripProps) {
  const percent = () => overallPercentComplete(props.counts);

  return (
    <section
      aria-label={DASHBOARD_STATS_STRIP_LABEL}
      class="overflow-hidden rounded-panel border border-line-soft bg-surface"
    >
      <div class="grid grid-cols-2 gap-px bg-line-soft sm:grid-cols-3">
        <StatCell
          label="Solved"
          value={String(props.counts.solved)}
          hint={
            props.weekSolved == null
              ? "Weekly activity unavailable"
              : props.weekSolved > 0
                ? `+${props.weekSolved} this week`
                : "No solves this week"
          }
        />
        <StatCell
          label="Remaining"
          value={String(props.counts.unsolved)}
          hint="Unsolved in your library"
        />
        <StatCell
          label="Complete"
          value={`${percent()}%`}
          hint={`${props.counts.solved} of ${props.counts.total} finished`}
        />
      </div>
      <p class="border-t border-line-soft px-5 py-3 text-xs leading-relaxed text-muted">{props.counts.total} problems across {props.platformCount} platform{props.platformCount === 1 ? "" : "s"}</p>
      <Show when={props.counts.total > 0}>
        <div class="border-t border-line-soft px-5 py-4">
          <ProgressBar
            value={percent()}
            label={`${percent()}% of problems solved`}
          />
        </div>
      </Show>
      <Show when={props.counts.total === 0 && !props.readOnly}>
        <p class="border-t border-line-soft px-5 py-4 text-sm text-muted">
          No problems yet.{" "}
          <a class="text-brand underline-offset-4 hover:underline" href={problemNewPath()}>
            Add a problem
          </a>{" "}
          or{" "}
          <a class="text-brand underline-offset-4 hover:underline" href={paths.app.topics()}>
            manage topics
          </a>
          .
        </p>
      </Show>
    </section>
  );
}