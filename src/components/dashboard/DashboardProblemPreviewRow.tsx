import { IconCheck } from "../../icons";
import type { ProblemResponse } from "../../lib/api/modules/problems.api";
import { formatDashboardWhen } from "../../lib/dashboard/format-dashboard-dates";
import { problemDetailPath } from "../../lib/problems/paths";
import { PlatformMark } from "../platforms/PlatformMark";

type DashboardProblemPreviewRowProps = {
  problem: ProblemResponse;
  /** Which timestamp to show on the right */
  whenField?: "createdAt" | "solvedAt";
};

export function DashboardProblemPreviewRow(props: DashboardProblemPreviewRowProps) {
  const whenField = () => props.whenField ?? "createdAt";
  const whenIso = () => {
    if (whenField() === "solvedAt" && props.problem.solvedAt) {
      return props.problem.solvedAt;
    }
    return props.problem.createdAt;
  };

  const topicLabel = () => props.problem.topics[0]?.name;

  return (
    <li class="min-w-0 rounded-control px-3 py-3 transition-colors duration-150 hover:bg-surface-muted/60 motion-reduce:transition-none">
      <div class="flex items-start justify-between gap-2">
        <a
          class="min-w-0 flex-1 break-words text-body font-semibold text-ink underline-offset-4 hover:text-brand hover:underline focus-visible:outline-offset-2"
          href={problemDetailPath(props.problem.id)}
        >
          {props.problem.title}
        </a>
        <span class="shrink-0 text-xs tabular-nums text-muted">
          {formatDashboardWhen(whenIso())}
        </span>
      </div>
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <PlatformMark
          slug={props.problem.platformSlug}
          url={props.problem.url}
          class="text-xs"
        />
        {topicLabel() && (
          <span class="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-medium text-brand">
            {topicLabel()}
          </span>
        )}
        {props.problem.difficulty && (
          <span class="text-xs text-muted capitalize">{props.problem.difficulty}</span>
        )}
        {props.problem.status === "solved" && (
          <span class="text-xs font-medium text-brand" aria-label="Solved">
            <IconCheck class="size-4" />
          </span>
        )}
      </div>
    </li>
  );
}