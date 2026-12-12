import { For, Match, Show, Switch } from "solid-js";
import { DASHBOARD_CONTINUE_LEARNING_HINT } from "../../lib/dashboard/activity-contract-copy";
import type { DashboardContinueGuide } from "../../lib/dashboard/load-dashboard-continue-learning";
import {
  learningGuidePath,
  learningImportPath,
  learningLibraryPath,
  learningNewGuidePath,
} from "../../lib/learning/paths";
import { Button } from "../ui/Button";
import { WorkspaceContentState } from "../app/WorkspaceContentState";
import { ProgressBar } from "../ui/ProgressBar";
import { LoadingPlaceholder } from "../ui/LoadingPlaceholder";

type DashboardContinueLearningSectionProps = {
  status: "idle" | "loading" | "ready" | "error";
  items: DashboardContinueGuide[];
  errorMessage?: string;
  onRetry?: () => void;
};

function ContinueLearningHeader() {
  return (
    <>
      <h2 id="dashboard-continue-learning" class="text-section font-semibold tracking-tight text-ink">
        Continue learning
      </h2>
      <p class="mt-1 text-sm text-muted">{DASHBOARD_CONTINUE_LEARNING_HINT}</p>
    </>
  );
}

export function DashboardContinueLearningSection(
  props: DashboardContinueLearningSectionProps,
) {
  return (
    <Switch>
      <Match when={props.status === "idle" || props.status === "loading"}>
        <section aria-labelledby="dashboard-continue-learning">
          <ContinueLearningHeader />
          <div class="mt-4">
            <LoadingPlaceholder variant="block" />
          </div>
        </section>
      </Match>
      <Match when={props.status === "error"}>
        <section aria-labelledby="dashboard-continue-learning">
          <ContinueLearningHeader />
          <div class="mt-4"><WorkspaceContentState kind="error" title="Could not load your guides." description={props.errorMessage} actions={props.onRetry ? <Button variant="secondary" onClick={() => props.onRetry?.()}>Try again</Button> : undefined} /></div>
        </section>
      </Match>
      <Match when={props.status === "ready"}>
        <section aria-labelledby="dashboard-continue-learning">
          <ContinueLearningHeader />
          <Show
            when={props.items.length > 0}
            fallback={
              <div class="mt-4"><WorkspaceContentState title="No guides yet." description="Create a learning path or bring an existing curriculum into Practice." actions={<><a class="ui-button" data-variant="primary" href={learningNewGuidePath()}>New guide</a><a class="ui-button" data-variant="secondary" href={learningImportPath()}>Import</a><a class="ui-button" data-variant="ghost" href={learningLibraryPath()}>All guides</a></>} /></div>
            }
          >
            <div class="mt-4 space-y-3">
              <div class="rounded-panel border border-line-soft bg-surface p-5 sm:p-6">
                <a
                  class="block break-words text-lg font-semibold leading-snug tracking-tight text-ink underline-offset-4 hover:text-brand hover:underline sm:text-xl"
                  href={learningGuidePath(props.items[0].guide.id)}
                >
                  {props.items[0].guide.title}
                </a>
                <Show when={props.items[0].progress && props.items[0].progress.totalRequired > 0 ? props.items[0].progress : undefined}>
                  {(progress) => (
                    <div class="mt-4 space-y-2">
                      <div class="flex flex-wrap justify-between gap-2 text-sm text-muted">
                        <span>{progress().completedRequired} of {progress().totalRequired} required steps</span>
                        <Show when={progress().percent !== null}><span class="font-semibold tabular-nums text-ink">{progress().percent}%</span></Show>
                      </div>
                      <Show when={progress().percent !== null}>
                        <ProgressBar value={progress().percent ?? 0} label="Required guide steps completed" />
                      </Show>
                    </div>
                  )}
                </Show>
                <Show when={props.items[0].nextTitle}>
                  {(title) => (
                    <p class="mt-4 break-words text-sm text-muted">Next step: <span class="font-medium text-ink">{title()}</span></p>
                  )}
                </Show>
                <a class="ui-button mt-4 inline-flex" data-variant="primary" href={props.items[0].resumeHref}>
                  {props.items[0].resumeLabel}
                </a>
              </div>
              <Show when={props.items.length > 1}>
                <div class="rounded-panel border border-line-soft bg-surface px-4 py-2">
                  <p class="py-2 text-xs font-semibold tracking-wide text-muted">Other active guides</p>
                  <ul class="divide-y divide-line-soft">
                    <For each={props.items.slice(1)}>
                      {(row) => (
                        <li class="flex min-w-0 flex-wrap items-center justify-between gap-2 py-3">
                          <div class="min-w-0">
                            <a class="break-words text-sm font-semibold text-ink hover:text-brand hover:underline" href={learningGuidePath(row.guide.id)}>{row.guide.title}</a>
                            <Show when={row.progress && row.progress.totalRequired > 0 && row.progress.percent !== null}>
                              <p class="text-xs text-muted">{row.progress?.percent}% of required steps</p>
                            </Show>
                          </div>
                          <a class="text-sm font-medium text-brand underline-offset-4 hover:underline" href={row.resumeHref}>{row.resumeLabel}</a>
                        </li>
                      )}
                    </For>
                  </ul>
                </div>
              </Show>
              <a class="inline-block text-label text-brand underline-offset-4 hover:underline" href={learningLibraryPath()}>View all guides</a>
            </div>
          </Show>
        </section>
      </Match>
    </Switch>
  );
}