import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import { createApiClient } from "../../../lib/api/client";
import { ApiError } from "../../../lib/api/errors";
import { createActivityResponsesApi, type ActivityResponse } from "../../../lib/api/modules/learning-activity-responses.api";

const api = createActivityResponsesApi(createApiClient());

/** Private, explicitly saved learner draft. Never affects step completion. */
export function ActivityResponsePanel(props: { guideId: string; blockId: string }) {
  const [saved, setSaved] = createSignal<ActivityResponse | null>(null);
  const [body, setBody] = createSignal("");
  const [loading, setLoading] = createSignal(true);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");
  const dirty = createMemo(() => saved() !== null && body() !== saved()!.body);

  createEffect(() => {
    const guideId = props.guideId;
    const blockId = props.blockId;
    const controller = new AbortController();
    setSaved(null);
    setBody("");
    setError("");
    setNotice("");
    setLoading(true);
    void api.get(guideId, blockId, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setSaved(result);
      setBody(result.body);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      setError(cause instanceof Error ? cause.message : "Could not load response.");
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    onCleanup(() => controller.abort());
  });

  async function save() {
    const existing = saved();
    if (!existing || loading() || saving() || !dirty() || body().length > 16_000) return;
    const submitted = body();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await api.save(props.guideId, props.blockId, existing.revision, submitted);
      setSaved(result);
      if (body() === submitted) setNotice("Your response was saved.");
      else setNotice("A newer unsaved edit is still in the editor.");
    } catch (cause) {
      const conflict = cause instanceof ApiError && cause.status === 409;
      setError(conflict
        ? "Your saved response has changed. Copy your draft before reloading; your current text has been preserved here."
        : cause instanceof Error ? cause.message : "Could not save your response.");
    } finally {
      setSaving(false);
    }
  }

  async function reload() {
    if (dirty() && !window.confirm("Discard your unsaved response and load the latest saved version?")) return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const result = await api.get(props.guideId, props.blockId);
      setSaved(result);
      setBody(result.body);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not reload response.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section class="mt-4 space-y-3 border-t border-line pt-4" aria-label="Your private activity response">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-semibold">Your response</h3>
        <span class="text-xs text-muted">Private draft · Not graded</span>
      </div>
      <Show when={loading()}>
        <p class="text-sm text-muted" role="status">Loading your saved response…</p>
      </Show>
      <Show when={error()}>
        <p class="text-sm text-danger" role="alert">{error()}</p>
      </Show>
      <Show when={notice()}>
        <p class="text-sm text-muted" role="status">{notice()}</p>
      </Show>
      <Show when={saved()}>
        <textarea class="ui-field min-h-[8rem] w-full resize-y"
          aria-label="Your activity response" maxlength={16000}
          value={body()} disabled={saving() || loading()}
          onInput={(event) => { setBody(event.currentTarget.value); setNotice(""); }}
          placeholder="Write what you tried, what happened, and what you learned." />
        <div class="flex flex-wrap items-center gap-2">
          <button class="ui-button" type="button" onClick={() => void save()}
            disabled={!dirty() || loading() || saving() || body().length > 16_000}>
            {saving() ? "Saving…" : "Save response"}
          </button>
          <button class="ui-button" type="button" data-variant="secondary"
            disabled={loading() || saving()} onClick={() => void reload()}>
            Reload saved response
          </button>
          <span role="status" class="text-xs text-muted">
            {dirty() ? "Unsaved changes" : saved()!.updatedAt ? "Saved" : "Not saved yet"}
          </span>
        </div>
      </Show>
    </section>
  );
}
