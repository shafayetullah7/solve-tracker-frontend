import { Show } from "solid-js";
import { ReadingMarkup } from "./ReadingMarkup";

export type ActivityPayload = {
  activityId?: string;
  title: string;
  instructions: string;
  expectedOutcome?: string;
  estimatedMinutes?: number;
};

export function isActivityPayload(value: unknown): value is ActivityPayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  return Object.keys(p).every((key) =>
    ["activityId", "title", "instructions", "expectedOutcome", "estimatedMinutes"].includes(key)) &&
    (p.activityId === undefined || (typeof p.activityId === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(p.activityId))) &&
    typeof p.title === "string" && p.title.trim().length > 0 && p.title.length <= 160 &&
    typeof p.instructions === "string" && p.instructions.trim().length > 0 && p.instructions.length <= 16_000 &&
    (p.expectedOutcome === undefined ||
      (typeof p.expectedOutcome === "string" && p.expectedOutcome.length <= 4_000)) &&
    (p.estimatedMinutes === undefined ||
      (typeof p.estimatedMinutes === "number" && Number.isInteger(p.estimatedMinutes) &&
        p.estimatedMinutes >= 1 && p.estimatedMinutes <= 480));
}

/** Instructional-only activity: no code execution, file upload, or grading. */
export function ActivityBlock(props: { payload: ActivityPayload }) {
  return <section class="study-activity min-w-0 space-y-3" aria-label="Hands-on activity">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-xs font-semibold uppercase tracking-wider text-muted">Hands-on activity</p>
      <Show when={props.payload.estimatedMinutes}>
        {(minutes) => <span class="text-xs text-muted">About {minutes()} minutes</span>}
      </Show>
    </div>
    <h2 class="text-lg font-semibold">{props.payload.title}</h2>
    <ReadingMarkup body={props.payload.instructions} />
    <Show when={props.payload.expectedOutcome?.trim()}>
      <div class="space-y-2 border-t border-line pt-3">
        <h3 class="font-semibold">Expected outcome</h3>
        <ReadingMarkup body={props.payload.expectedOutcome ?? ""} />
      </div>
    </Show>
  </section>;
}
