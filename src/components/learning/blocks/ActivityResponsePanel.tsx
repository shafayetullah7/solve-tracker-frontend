import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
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
  const [versions, setVersions] = createSignal<{ revision: string; body: string; savedAt: string }[]>([]);
  const [historyOpen, setHistoryOpen] = createSignal(false);
  const [historyLoading, setHistoryLoading] = createSignal(false);
  const [selectedRevision, setSelectedRevision] = createSignal("");
  const selectedVersion = createMemo(() => versions().find((item) => item.revision === selectedRevision()));
  const dirty = createMemo(() => saved() !== null && body() !== saved()!.body);

  createEffect(() => {
    const guideId = props.guideId;
    const blockId = props.blockId;
    const controller = new AbortController();
    setSaved(null);
    setBody("");
    setError("");
    setNotice("");
    setHistoryOpen(false);
    setVersions([]);
    setSelectedRevision("");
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
  }, undefined);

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

  async function loadHistory() {
    if (historyLoading()) return;
    setHistoryLoading(true);
    setError("");
    try {
      const result = await api.history(props.guideId, props.blockId);
      setVersions(result.items);
      setSelectedRevision(result.items[0]?.revision ?? "");
      setHistoryOpen(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load response history.");
    } finally {
      setHistoryLoading(false);
    }
  }

  function useVersion() {
    const version = selectedVersion();
    if (!version || saving() || loading()) return;
    if (dirty() && !window.confirm("Replace your unsaved editor text with this historical version?")) return;
    setBody(version.body);
    setNotice("Historical version loaded into the editor. Choose Save response to create a new revision.");
  }

  async function deleteResponse() {
    const existing = saved();
    if (!existing || existing.revision === "0" || saving() || loading()) return;
    if (!window.confirm("Permanently delete this response and ALL its saved versions? This cannot be undone.")) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api.delete(props.guideId, props.blockId, existing.revision);
      setSaved({ blockId: props.blockId, revision: "0", body: "", updatedAt: null });
      setBody("");
      setVersions([]);
      setSelectedRevision("");
      setHistoryOpen(false);
      setNotice("Your response and version history were deleted.");
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 409
        ? "The response changed before deletion. Reload to review the current version; nothing was deleted."
        : cause instanceof Error ? cause.message : "Could not delete the response.");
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
          <button class="ui-button" type="button" data-variant="secondary"
            disabled={loading() || saving() || historyLoading()} onClick={() => void loadHistory()}>
            {historyLoading() ? "Loading versions…" : "View history"}
          </button>
          <Show when={saved()!.revision !== "0"}>
            <button class="ui-button" type="button" data-variant="ghost"
              disabled={saving() || loading()} onClick={() => void deleteResponse()}>
              Delete response and history
            </button>
          </Show>
          <span role="status" class="text-xs text-muted">
            {dirty() ? "Unsaved changes" : saved()!.updatedAt ? "Saved" : "Not saved yet"}
          </span>
        </div>
        <Show when={historyOpen()}>
          <div class="space-y-2 rounded-control border border-line p-3">
            <h4 class="text-sm font-semibold">Saved versions (most recent 50)</h4>
            <Show when={versions().length === 0}>
              <p class="text-sm text-muted">No saved revisions yet.</p>
            </Show>
            <Show when={versions().length > 0}>
              <label class="block space-y-1 text-sm">
                <span class="text-muted">Choose a saved version</span>
                <select class="ui-field w-full" aria-label="Saved activity version"
                  value={selectedRevision()} onChange={(event) => setSelectedRevision(event.currentTarget.value)}>
                  <For each={versions()}>{(entry) =>
                    <option value={entry.revision}>Revision {entry.revision} · {entry.savedAt}</option>
                  }</For>
                </select>
              </label>
              <pre class="max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-control bg-surface-muted p-3 text-sm">{selectedVersion()?.body}</pre>
              <button class="ui-button" type="button" data-variant="secondary"
                disabled={loading() || saving() || !selectedVersion()} onClick={useVersion}>
                Use this version in editor
              </button>
              <p class="text-xs text-muted">Selecting a version does not overwrite your saved response. Save it explicitly to create a new revision.</p>
            </Show>
          </div>
        </Show>
      </Show>
    </section>
  );
}
