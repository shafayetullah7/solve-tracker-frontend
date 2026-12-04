import { Match, Switch } from "solid-js";
import type { ProblemResponse } from "../../lib/api/modules/problems.api";
import { dashboardBrowseHref } from "../../lib/dashboard/dashboard-queries";
import { problemNewPath } from "../../lib/problems/paths";
import { Button } from "../ui/Button";
import { LoadingPlaceholder } from "../ui/LoadingPlaceholder";
import { DashboardProblemPreviewRow } from "./DashboardProblemPreviewRow";

type Props = {
  status: "idle" | "loading" | "ready" | "error";
  problems: ProblemResponse[];
  errorMessage?: string;
  onRetry?: () => void;
};

/** A single actionable problem preview; full queues live in the library. */
export function DashboardContinuePracticeSection(props: Props) {
  return (
    <section aria-labelledby="dashboard-continue-practice" class="min-w-0">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="dashboard-continue-practice" class="text-section font-semibold tracking-tight text-ink">Continue practising</h2>
        <a class="text-label text-brand underline-offset-4 hover:underline" href={dashboardBrowseHref("focusQueue")}>
          All unsolved
        </a>
      </div>
      <p class="mt-1 text-sm text-muted">Start with an unsolved problem from your queue.</p>
      <Switch>
        <Match when={props.status === "idle" || props.status === "loading"}>
          <div class="mt-4"><LoadingPlaceholder variant="block" /></div>
        </Match>
        <Match when={props.status === "error"}>
          <div class="mt-4 rounded-panel border border-line-soft bg-surface p-4" role="alert">
            <p class="text-sm text-muted">{props.errorMessage ?? "Could not load your problems."}</p>
            {props.onRetry && <Button variant="secondary" class="mt-3" onClick={() => props.onRetry?.()}>Try again</Button>}
          </div>
        </Match>
        <Match when={props.status === "ready"}>
          <div class="mt-4 rounded-panel border border-line bg-surface p-4">
            {props.problems.length > 0 ? (
              <>
                <ul><DashboardProblemPreviewRow problem={props.problems[0]} /></ul>
                <p class="mt-3 border-t border-line-soft pt-3 text-xs text-muted">Showing the oldest unsolved problem in your queue.</p>
              </>
            ) : (
              <div class="space-y-3">
                <p class="text-sm text-muted">No unsolved problems in your queue.</p>
                <a class="ui-button" data-variant="secondary" href={problemNewPath()}>Add a problem</a>
              </div>
            )}
          </div>
        </Match>
      </Switch>
    </section>
  );
}
