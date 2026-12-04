import {
  DASHBOARD_UNSOLVED_BROWSE_HREF,
  DASHBOARD_UNTAGGED_BROWSE_HREF,
} from "../../lib/dashboard/dashboard-queries";
import { paths } from "../../router";
import { Button } from "../ui/Button";

const pillClass =
  "inline-flex min-h-9 items-center rounded-full border border-line-soft bg-surface px-3 py-1.5 text-label font-medium text-muted transition-colors duration-150 hover:border-line hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none";

type DashboardToolbarProps = {
  total?: number;
  unsolvedCount?: number;
  untaggedCount?: number;
  onRefresh?: () => void;
  refreshing?: boolean;
};

export function DashboardToolbar(props: DashboardToolbarProps) {
  const showTotal = () => typeof props.total === "number";
  const showUnsolved = () => typeof props.unsolvedCount === "number";
  const showUntagged = () => typeof props.untaggedCount === "number";

  return (
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <nav aria-label="Dashboard actions" class="flex flex-wrap items-center gap-2">
      <a class={pillClass} href={paths.app.problems()}>
        Browse library{showTotal() ? ` (${props.total})` : ""}
      </a>
      {showUnsolved() && (
        <a class={pillClass} href={DASHBOARD_UNSOLVED_BROWSE_HREF}>
          Unsolved ({props.unsolvedCount})
        </a>
      )}
      {showUntagged() && (
        <a class={pillClass} href={DASHBOARD_UNTAGGED_BROWSE_HREF}>
          Untagged ({props.untaggedCount})
        </a>
      )}
      <a class="inline-flex min-h-10 items-center px-2 text-label font-medium text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href={paths.app.topics()}>
        Manage topics
      </a>
      </nav>
      {props.onRefresh && (
        <Button
          variant="secondary"
          class="!min-h-10 !px-3 !py-1.5 !text-label"
          disabled={props.refreshing}
          onClick={() => props.onRefresh!()}
        >
          Re-fetch
        </Button>
      )}
    </div>
  );
}