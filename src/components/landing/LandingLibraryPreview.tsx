import { For } from "solid-js";
import { PlatformMark } from "../platforms/PlatformMark";
import { Badge } from "../ui/Badge";

import { LANDING_PREVIEW_ARIA } from "./landing-copy";
import {
  LANDING_PREVIEW_PROBLEM,
  LANDING_PREVIEW_PROBLEM_SECOND,
  type LandingPreviewProblem,
} from "./landing-preview-data";

function PreviewRow(props: { problem: LandingPreviewProblem }) {
  return (
    <li class="border-b border-line pb-4 last:border-0 last:pb-0">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0 flex-1 space-y-2.5">
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-body font-medium text-ink">{props.problem.title}</span>
            <Badge tone={props.problem.status === "solved" ? "success" : "neutral"}>
              {props.problem.status === "solved" ? "Solved" : "Unsolved"}
            </Badge>
          </div>
          <PlatformMark slug={props.problem.slug} />
          <div class="flex flex-wrap gap-2">
            <For each={props.problem.topics}>
              {(topic) => <Badge tone="brand">{topic}</Badge>}
            </For>
          </div>
        </div>
      </div>
    </li>
  );
}

export function LandingLibraryPreview() {
  return (
    <div
      class="rounded-panel border border-line bg-surface p-5 shadow-panel ring-1 ring-line/60 sm:p-6"
      role="region"
      aria-label={LANDING_PREVIEW_ARIA}
    >
      <p class="mb-4 text-caption font-medium text-muted">Illustrative preview</p>
      <div class="mb-5 rounded-control border border-line bg-surface-muted/40 p-4">
        <p class="text-label font-semibold text-ink">Embedded Rust foundations</p>
        <p class="mt-1 text-caption text-muted">Sample guide · 3 of 8 required steps complete</p>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-label="Example guide progress" aria-valuemin={0} aria-valuemax={8} aria-valuenow={3}>
          <div class="h-full w-[37.5%] rounded-full bg-brand" />
        </div>
        <p class="mt-3 text-caption text-muted">Completed: toolchain setup · Next: ownership and memory</p>
      </div>
      <p class="mb-3 border-b border-line pb-2 text-label font-medium text-ink">Coding problem library</p>
      <ul class="space-y-4">
        <PreviewRow problem={LANDING_PREVIEW_PROBLEM} />
        <PreviewRow problem={LANDING_PREVIEW_PROBLEM_SECOND} />
      </ul>
    </div>
  );
}