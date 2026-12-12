import { For, Show } from "solid-js";
import { PlatformIcon } from "../platforms/PlatformIcon";
import { WorkspacePageHeader } from "../app/WorkspacePageHeader";
import type { PlatformProgress } from "../../lib/api/modules/progress.api";
import { dashboardSyncLabel } from "../../lib/dashboard/dashboard-sync-label";

type DashboardPageHeaderProps = {
  /** Omit while progress is loading or failed — no sync label is shown. */
  platforms?: PlatformProgress[];
};

export function DashboardPageHeader(props: DashboardPageHeaderProps) {

  return (
    // Platforms describe the library, so they sit with the description
    // rather than floating beside the title like an action.
    <WorkspacePageHeader class="mb-8" eyebrow="Personal workspace" title="Your practice" description="Continue your learning, pick up a problem, and see how far you have come." metadata={
      <Show when={props.platforms}>
        {(platforms) => (
          <p class="inline-flex flex-wrap items-center gap-2 text-label text-muted" role="status">
            <For each={platforms().slice(0, 2)}>
              {(platform) => <PlatformIcon slug={platform.slug === "other" ? undefined : platform.slug} brandColor class="h-4 w-4" title={platform.name} />}
            </For>
            {dashboardSyncLabel(platforms())}
          </p>
        )}
      </Show>
    } />
  );
}