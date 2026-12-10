import { Show } from "solid-js";
import { WorkspacePageHeader } from "../app/WorkspacePageHeader";
import type { PlatformProgress } from "../../lib/api/modules/progress.api";
import { dashboardSyncLabel } from "../../lib/dashboard/dashboard-sync-label";

type DashboardPageHeaderProps = {
  /** Omit while progress is loading or failed — no sync label is shown. */
  platforms?: PlatformProgress[];
};

export function DashboardPageHeader(props: DashboardPageHeaderProps) {

  return (
    <WorkspacePageHeader class="mb-8" eyebrow="Personal workspace" title="Your practice" description="Continue your learning, pick up a problem, and see how far you have come." actions={
      <Show when={props.platforms}>
        {(platforms) => (
          <p
            class="inline-flex shrink-0 items-center gap-2 text-label text-muted"
            role="status"
          >
            <span class="size-2 rounded-full bg-brand" aria-hidden="true" />
            {dashboardSyncLabel(platforms())}
          </p>
        )}
      </Show>
    } />
  );
}