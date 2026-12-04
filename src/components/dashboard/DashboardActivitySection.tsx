import { createMemo, Match, Show, Switch } from "solid-js";
import type { ProgressActivityResponse } from "../../lib/api/modules/progress.api";
import { DASHBOARD_ACTIVITY_SUBTITLE } from "../../lib/dashboard/activity-contract-copy";
import { problemNewPath } from "../../lib/problems/paths";
import { paths } from "../../router";
import { Button } from "../ui/Button";
import { LoadingPlaceholder } from "../ui/LoadingPlaceholder";
import { DashboardActivityChart } from "./DashboardActivityChart";
import { DashboardStreakBadge } from "./DashboardStreakBadge";

const linkClass =
  "text-brand underline-offset-4 hover:underline focus-visible:outline-offset-2";

type DashboardActivitySectionProps = {
  status: "idle" | "loading" | "ready" | "error";
  data?: ProgressActivityResponse;
  errorMessage?: string;
  onRetry?: () => void;
  readOnly?: boolean;
};

function isActivityEmpty(data: ProgressActivityResponse): boolean {
  return data.weeks.every((row) => row.added === 0 && row.solved === 0);
}

function momentumLabel(data: ProgressActivityResponse): string | null {
  const recent = data.weeks.slice(-2);
  if (recent.length < 2) return null;
  const [prev, curr] = recent;
  const prevTotal = prev.added + prev.solved;
  const currTotal = curr.added + curr.solved;
  if (prevTotal === 0 && currTotal === 0) return null;
  if (prevTotal === 0) return "Activity picking up";
  const pct = Math.round(((currTotal - prevTotal) / prevTotal) * 100);
  if (pct === 0) return "Steady week";
  return `${pct > 0 ? "+" : ""}${pct}% vs last week`;
}

export function DashboardActivitySection(props: DashboardActivitySectionProps) {
  const chartData = createMemo(() => {
    if (!props.data) return undefined;
    return {
      ...props.data,
      weeks: props.data.weeks.slice(-8),
    };
  });

  return (
    <section
      aria-labelledby="dashboard-activity"
      class="min-w-0 rounded-panel border border-line-soft bg-surface px-5 py-5 text-ink"
    >
      <div class="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 id="dashboard-activity" class="text-section font-semibold tracking-tight text-ink">
            Activity
          </h2>
          <p class="mt-1 text-label text-muted">{DASHBOARD_ACTIVITY_SUBTITLE}</p>
        </div>
        <Show when={props.status === "ready" && props.data}>
          {(data) => <DashboardStreakBadge streak={data().streak} />}
        </Show>
      </div>
      <Switch>
        <Match when={props.status === "idle" || props.status === "loading"}>
          <div class="mt-4">
            <LoadingPlaceholder variant="block" />
          </div>
        </Match>
        <Match when={props.status === "error"}>
          <div class="mt-4 space-y-4" role="alert">
            <p class="text-muted">{props.errorMessage ?? "Could not load activity."}</p>
            {props.onRetry ? (
              <Button variant="secondary" onClick={() => props.onRetry!()}>
                Try again
              </Button>
            ) : null}
          </div>
        </Match>
        <Match when={props.status === "ready" && props.data}>
          {(data) => (
            <>
              {isActivityEmpty(data()) ? (
                <p class="mt-4 text-muted">
                  {props.readOnly ? (
                    "No activity in this window yet."
                  ) : (
                    <>
                      No activity in this window yet.{" "}
                      <a class={linkClass} href={paths.app.problems()}>
                        Browse library
                      </a>{" "}
                      or{" "}
                      <a class={linkClass} href={problemNewPath()}>
                        add a problem
                      </a>
                      .
                    </>
                  )}
                </p>
              ) : (
                <div class="mt-4">
                  <Show when={chartData()}>
                    {(cd) => (
                      <DashboardActivityChart data={cd()} showTable />
                    )}
                  </Show>
                  <p class="mt-3 text-label">
                    <span class="text-muted">{momentumLabel(data()) ?? ""}</span>
                  </p>
                </div>
              )}
            </>
          )}
        </Match>
      </Switch>
    </section>
  );
}