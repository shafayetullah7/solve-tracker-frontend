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
    <li class="border-b border-line-soft pb-3 last:border-0 last:pb-0">
      <div class="min-w-0 space-y-2">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-label font-medium text-ink">{props.problem.title}</span>
          <Badge tone={props.problem.status === "solved" ? "success" : "neutral"}>
            {props.problem.status === "solved" ? "Solved" : "Unsolved"}
          </Badge>
        </div>
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
          <PlatformMark slug={props.problem.slug} />
          <div class="flex flex-wrap gap-1.5">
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
    <div class="rounded-panel border border-line-soft bg-surface p-5 shadow-panel sm:p-6" role="region" aria-label={LANDING_PREVIEW_ARIA}>
      <p class="mb-4 text-caption font-medium text-muted">Illustrative workspace preview</p>
      <section aria-labelledby="landing-preview-guide" class="rounded-control bg-surface-muted/50 p-4">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <h2 id="landing-preview-guide" class="text-label font-semibold text-ink">Embedded Rust foundations</h2>
          <Badge tone="brand">Study guide</Badge>
        </div>
        <p class="mt-1 text-caption text-muted">3 of 8 required steps complete</p>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-surface-muted" role="progressbar" aria-label="Example guide progress" aria-valuemin={0} aria-valuemax={8} aria-valuenow={3}>
          <div class="h-full w-[37.5%] rounded-full bg-brand" />
        </div>
        <ol class="mt-4 space-y-2 border-l-2 border-line-soft pl-3 text-caption">
          <li class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-muted">1. Toolchain and debugging</span>
            <span class="font-medium text-success">Complete</span>
          </li>
          <li class="flex flex-wrap items-center justify-between gap-2">
            <span class="font-medium text-ink">2. Ownership and memory</span>
            <span class="text-muted">Next step</span>
          </li>
          <li class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-muted">3. Peripherals and GPIO</span>
            <span class="text-muted">Not started</span>
          </li>
        </ol>
      </section>
      <section aria-labelledby="landing-preview-problems" class="mt-5">
        <h2 id="landing-preview-problems" class="mb-3 border-b border-line-soft pb-2 text-label font-semibold text-ink">Coding problem library</h2>
        <ul class="space-y-3">
          <PreviewRow problem={LANDING_PREVIEW_PROBLEM} />
          <PreviewRow problem={LANDING_PREVIEW_PROBLEM_SECOND} />
        </ul>
      </section>
    </div>
  );
}
