import { createSignal, For, Show } from "solid-js";
import { safeLearningExternalHref } from "../../../lib/learning/safe-external-url";
import type { ApiClient } from "../../../lib/api/client";
import { ChecklistProgressBlock } from "./ChecklistProgressBlock";
import type { ContentBlock } from "../../../lib/api/modules/learning-guides.api";
import { learningAssessmentPath } from "../../../lib/learning/paths";
import { ProblemBlockPanel } from "./ProblemBlockPanel";
import { ReadingMarkup } from "./ReadingMarkup";
import { CalloutBlock, type CalloutPayload } from "./CalloutBlock";
import { ActivityBlock, isActivityPayload } from "./ActivityBlock";
import { LearningImageBlock, isLearningImagePayload } from "./LearningImageBlock";
import { ActivityResponsePanel } from "./ActivityResponsePanel";
import { MathPreview, type MathPayload } from "./MathPreview";
import { PublishedAssessment } from "./PublishedAssessment";
import { DiagramPreview, isDiagramPayload } from "./DiagramPreview";

function textBody(payload: Record<string, unknown>): string {
  return typeof payload.body === "string" ? payload.body : "";
}

function calloutPayload(payload: Record<string, unknown>): CalloutPayload | undefined {
  const tone = payload.tone;
  if ((tone !== "note" && tone !== "tip" && tone !== "warning") ||
    typeof payload.title !== "string" || typeof payload.body !== "string") return;
  return { tone, title: payload.title, body: payload.body };
}

function mathPayload(payload: Record<string, unknown>): MathPayload | undefined {
  if ((payload.mode !== "inline" && payload.mode !== "display") ||
    typeof payload.source !== "string" || !payload.source.trim() ||
    payload.source.length > 8000 ||
    (payload.caption !== undefined && typeof payload.caption !== "string")) return;
  return { mode: payload.mode, source: payload.source, ...(typeof payload.caption === "string" ? { caption: payload.caption } : {}) };
}

function codeBody(payload: Record<string, unknown>): { language?: string; body: string } {
  return {
    language: typeof payload.language === "string" ? payload.language : undefined,
    body: typeof payload.body === "string" ? payload.body : "",
  };
}

function checklistItems(payload: Record<string, unknown>) {
  if (!Array.isArray(payload.items)) return [];
  return payload.items.filter(
    (item): item is { id: string; label: string } =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as { id?: string }).id === "string" &&
      typeof (item as { label?: string }).label === "string",
  );
}

function CodeSnippet(props: { payload: Record<string, unknown> }) {
  const snippet = () => codeBody(props.payload);
  const [copyStatus, setCopyStatus] = createSignal("");
  const [wrap, setWrap] = createSignal(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(snippet().body);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Copy unavailable");
    }
  }
  return (
    <div class="study-code min-w-0" data-wrap={wrap() ? "true" : "false"}>
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
        <span class="text-xs font-semibold uppercase tracking-wider text-muted">{snippet().language || "Code"}</span>
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs text-muted" role="status">{copyStatus()}</span>
          <button type="button" class="ui-button" data-variant="ghost" aria-pressed={wrap() ? "true" : "false"} onClick={() => setWrap(!wrap())}>Wrap lines</button>
          <button type="button" class="ui-button" data-variant="ghost" onClick={() => void copy()}>Copy code</button>
        </div>
      </div>
      <pre class="overflow-x-auto" tabindex="0" aria-label="Code snippet"><code>{snippet().body}</code></pre>
    </div>
  );
}

export function BlockList(props: {
  blocks: readonly (Pick<ContentBlock, "id" | "type" | "payload"> &
    Partial<Omit<ContentBlock, "id" | "type" | "payload">>)[];
  publishedImageUrl?: (blockId: string) => string | undefined;
  guideId?: string;
  returnNodeId?: string;
  contentRevision?: string;
  client?: ApiClient;
}) {
  return (
    <div class="study-content">
      <Show when={props.blocks.length === 0}>
        <p class="rounded-control border border-dashed border-line p-5 text-sm text-muted">No content for this step yet.</p>
      </Show>
      <For each={props.blocks}>
        {(block) => (
          <div class="min-w-0">
            <Show when={block.type === "text"}>
              <ReadingMarkup body={textBody(block.payload)} />
            </Show>
            <Show when={block.type === "code"}>
              <CodeSnippet payload={block.payload} />
            </Show>
            <Show when={block.type === "callout"}>
              <Show when={calloutPayload(block.payload)} fallback={<p class="text-sm text-muted">Callout content unavailable.</p>}>
                {(payload) => <CalloutBlock payload={payload()} />}
              </Show>
            </Show>
            <Show when={block.type === "math"}>
              <Show when={mathPayload(block.payload)} fallback={<p class="text-sm text-muted">Equation content unavailable.</p>}>
                {(payload) => <MathPreview payload={payload()} />}
              </Show>
            </Show>
            <Show when={block.type === "image"}>
              <Show when={!props.publishedImageUrl} fallback={
                <figure class="study-resource min-w-0 space-y-2">
                  <Show when={block.payload.available !== false && props.publishedImageUrl?.(block.id)} fallback={
                    <p class="rounded-control border border-dashed border-line p-4 text-sm text-muted">
                      Image unavailable{typeof block.payload.altText === "string" && block.payload.altText ? `: ${block.payload.altText}` : "."}
                    </p>
                  }>
                    {(url) => <img src={url()} alt={String(block.payload.altText ?? "")}
                      loading="lazy" decoding="async" referrerpolicy="no-referrer" class="h-auto max-w-full rounded-control" />}
                  </Show>
                  <Show when={typeof block.payload.caption === "string"}>
                    <figcaption class="text-sm text-muted">{String(block.payload.caption)}</figcaption>
                  </Show>
                </figure>
              }>
                <Show when={isLearningImagePayload(block.payload)}
                  fallback={<p class="text-sm text-muted">Image content unavailable.</p>}>
                  <LearningImageBlock guideId={props.guideId}
                    payload={block.payload as import("./LearningImageBlock").LearningImagePayload} />
                </Show>
              </Show>
            </Show>
            <Show when={block.type === "activity"}>
              <Show when={isActivityPayload(block.payload)} fallback={<p class="text-sm text-muted">Activity content unavailable.</p>}>
                <>
                  <ActivityBlock payload={block.payload as import("./ActivityBlock").ActivityPayload} />
                  <Show when={props.guideId && typeof block.payload.activityId === "string"}>
                    <ActivityResponsePanel guideId={props.guideId!} blockId={block.id} />
                  </Show>
                  <Show when={props.guideId && !block.payload.activityId}>
                    <p class="mt-3 text-sm text-muted">Saved responses are not enabled for this older activity. Open its step editor and choose Enable learner responses, then save the step.</p>
                  </Show>
                </>
              </Show>
            </Show>
            <Show when={block.type === "diagram"}>
              <Show when={isDiagramPayload(block.payload)} fallback={<p class="text-sm text-muted">Diagram content unavailable.</p>}>
                <DiagramPreview payload={block.payload as import("./DiagramPreview").DiagramPayload} />
              </Show>
            </Show>
            <Show when={block.type === "link"}>
              {(() => {
                const url = safeLearningExternalHref(block.payload.url);
                const label = typeof block.payload.label === "string" && block.payload.label.trim() ? block.payload.label : url;
                return (
                  <div class="study-resource">
                    <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Resource</p>
                    <Show when={url} fallback={<p class="text-sm text-muted">Resource link unavailable.</p>}>
                      {(href) => <><a class="block font-medium text-brand underline-offset-4 hover:underline" href={href()} rel="noopener noreferrer" target="_blank">{label} <span aria-hidden="true">↗</span><span class="sr-only"> (opens in a new tab)</span></a><p class="mt-1 break-all text-xs text-muted">{new URL(href()).hostname}</p></>}
                    </Show>
                  </div>
                );
              })()}
            </Show>
            <Show when={block.type === "checklist"}>
              <Show when={props.guideId && props.returnNodeId && props.contentRevision && props.client}
                fallback={
                  <section class="study-activity">
                    <h2 class="mb-3 text-base font-semibold">Checklist</h2>
                    <ul class="list-disc space-y-2 pl-5 text-body leading-relaxed text-ink">
                      <For each={checklistItems(block.payload)}>{(item) => <li class="break-words">{item.label}</li>}</For>
                    </ul>
                  </section>
                }>
                <ChecklistProgressBlock
                  guideId={props.guideId!}
                  nodeId={props.returnNodeId!}
                  contentRevision={props.contentRevision!}
                  client={props.client!}
                  items={checklistItems(block.payload)}
                />
              </Show>
            </Show>
            <Show when={block.type === "problem"}>
              <section class="study-activity">
                <p class="mb-3 text-xs font-semibold uppercase tracking-widest text-muted">Practice</p>
                <ProblemBlockPanel block={block} guideId={props.guideId} returnNodeId={props.returnNodeId} readOnly={Boolean(props.publishedImageUrl)} />
              </section>
            </Show>
            <Show when={block.type === "assessment" && Boolean(props.publishedImageUrl)}>
              <PublishedAssessment payload={block.payload} />
            </Show>
            <Show when={block.type === "assessment" && !props.publishedImageUrl}>
              {(() => {
                const assessmentId = typeof block.payload.assessmentId === "string" ? block.payload.assessmentId : "";
                const label = typeof block.payload.label === "string" && block.payload.label.trim().length > 0 ? block.payload.label : "Take assessment";
                const guideId = props.guideId;
                return (
                  <section class="study-activity">
                    <p class="mb-2 text-xs font-semibold uppercase tracking-widest text-muted">Knowledge check</p>
                    <h2 class="text-lg font-semibold">{label}</h2>
                    <Show when={guideId && assessmentId} fallback={<p class="mt-2 text-sm text-muted">Assessment unavailable.</p>}>
                      <p class="mt-2 text-sm text-muted">Check your understanding before moving on.</p>
                      <a class="ui-button mt-4" data-variant="primary" href={props.returnNodeId ? `${learningAssessmentPath(guideId!, assessmentId)}?step=${encodeURIComponent(props.returnNodeId)}` : learningAssessmentPath(guideId!, assessmentId)}>
                        {label}
                      </a>
                    </Show>
                  </section>
                );
              })()}
            </Show>
          </div>
        )}
      </For>
    </div>
  );
}
