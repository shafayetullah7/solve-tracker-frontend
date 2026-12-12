import { Match, Switch } from "solid-js";
import type { ProgressCounts } from "../../lib/api/modules/progress.api";

export type ProgressLoadStatus = "idle" | "loading" | "ready" | "error";

type LibraryProgressStripProps = {
  loadStatus: () => ProgressLoadStatus;
  overall: () => ProgressCounts | undefined;
  errorMessage: () => string | undefined;
};

export function LibraryProgressStrip(props: LibraryProgressStripProps) {
  return (
    <div class="mt-3 text-label text-muted">
      <Switch>
        <Match when={props.loadStatus() === "loading" || props.loadStatus() === "idle"}>
          <span role="status">Loading progress…</span>
        </Match>
        <Match when={props.loadStatus() === "error"}>
          <span role="status">{props.errorMessage()}</span>
        </Match>
        <Match when={props.loadStatus() === "ready" && props.overall()}>
          <span class="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums" role="status">
            <span><strong class="font-semibold text-ink">{props.overall()!.total}</strong> total</span>
            <span><strong class="font-semibold text-success">{props.overall()!.solved}</strong> solved</span>
            <span><strong class="font-semibold text-ink">{props.overall()!.unsolved}</strong> unsolved</span>
          </span>
        </Match>
      </Switch>
    </div>
  );
}