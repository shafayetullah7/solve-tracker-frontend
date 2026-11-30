import { createEffect, createMemo, createSignal, onCleanup, Show } from 'solid-js';
import { useBeforeLeave } from '@solidjs/router';
import type { ApiClient } from '../../../lib/api/client';
import { ApiError } from '../../../lib/api/errors';
import { createLearningNotesApi, type LearningNote } from '../../../lib/api/modules/learning-notes.api';
import { Button } from '../../ui/Button';

export function PrivateNodeNotes(props: { guideId: string; nodeId: string; client: ApiClient }) {
  const api = createLearningNotesApi(props.client);
  const [note, setNote] = createSignal<LearningNote>();
  const [body, setBody] = createSignal('');
  const [loading, setLoading] = createSignal(true);
  const [saving, setSaving] = createSignal(false);
  const [error, setError] = createSignal('');
  const [notice, setNotice] = createSignal('');
  const dirty = createMemo(() => note() !== undefined && body() !== note()!.body);
  let active = true;
  onCleanup(() => { active = false; });

  createEffect(
    () => [props.guideId, props.nodeId, props.client] as const,
    ([guideId, nodeId]) => {
      const controller = new AbortController();
      setNote(undefined);
      setBody('');
      setError('');
      setNotice('');
      setLoading(true);
      void api.get(guideId, nodeId, controller.signal).then(value => {
        if (controller.signal.aborted) return;
        setNote(value);
        setBody(value.body);
      }).catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : 'Could not load private notes.');
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
      onCleanup(() => controller.abort());
    },
  );

  useBeforeLeave((event) => {
    if (!dirty() && !saving()) return;
    event.preventDefault();
    if (!saving() && window.confirm('Leave this step without saving your notes?')) event.retry(true);
  });

  async function save() {
    const previous = note();
    if (!previous || loading() || saving() || !dirty() || body().length > 16_000) return;
    const submission = body();
    const guideId = props.guideId;
    const nodeId = props.nodeId;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const result = await api.save(guideId, nodeId, previous.revision, submission);
      if (!active || props.guideId !== guideId || props.nodeId !== nodeId) return;
      setNote(result);
      setNotice(body() === submission ? 'Notes saved.' : 'Saved; newer unsaved edits remain.');
    } catch (cause) {
      if (!active || props.guideId !== guideId || props.nodeId !== nodeId) return;
      setError(cause instanceof ApiError && cause.status === 409
        ? 'Your notes changed in another session. Your draft is still here; copy it before reloading.'
        : cause instanceof Error ? cause.message : 'Save failed. Your draft is still here.');
    } finally {
      if (active) setSaving(false);
    }
  }

  async function reload() {
    if (saving() || loading()) return;
    if (dirty() && !window.confirm('Discard unsaved changes and reload your notes?')) return;
    const guideId = props.guideId;
    const nodeId = props.nodeId;
    setLoading(true);
    setError('');
    setNotice('');
    try {
      const current = await api.get(guideId, nodeId);
      if (!active || props.guideId !== guideId || props.nodeId !== nodeId) return;
      setNote(current);
      setBody(current.body);
    } catch (cause) {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not reload private notes.');
    } finally {
      if (active) setLoading(false);
    }
  }

  async function remove() {
    const current = note();
    if (!current || current.revision === '0' || dirty() || saving() || loading()) return;
    if (!window.confirm('Permanently delete these private notes? This cannot be undone.')) return;
    const guideId = props.guideId;
    const nodeId = props.nodeId;
    setSaving(true);
    setError('');
    try {
      await api.delete(guideId, nodeId, current.revision);
      if (!active || props.guideId !== guideId || props.nodeId !== nodeId) return;
      setNote({ nodeId, revision: '0', body: '', updatedAt: null });
      setBody('');
      setNotice('Notes deleted.');
    } catch (cause) {
      if (active) setError(cause instanceof Error ? cause.message : 'Could not delete notes.');
    } finally {
      if (active) setSaving(false);
    }
  }

  return (
    <section aria-label="Private study notes" class="space-y-3 border-t border-line pt-6">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="text-xl font-semibold tracking-tight">My notes</h2>
        <span class="text-xs text-muted">Private to you · Not part of guide exports</span>
      </div>
      <p class="text-sm text-muted">Capture ideas, questions and observations for this step. Notes do not change completion.</p>
      <Show when={error()}>{message => <p role="alert" class="text-sm text-danger">{message()}</p>}</Show>
      <Show when={notice()}>{message => <p role="status" class="text-sm text-muted">{message()}</p>}</Show>
      <Show when={loading()}>
        <p role="status" class="text-sm text-muted">Loading notes…</p>
      </Show>
      <Show when={note()}>
        <textarea
          class="ui-field min-h-[10rem] w-full resize-y"
          aria-label="My private notes for this step"
          placeholder="What did you learn? What would you like to revisit?"
          maxlength={16000}
          value={body()}
          disabled={saving() || loading()}
          onInput={event => { setBody(event.currentTarget.value); setNotice(''); }}
        />
        <div class="flex flex-wrap items-center gap-2">
          <Button type="button" onClick={() => void save()} disabled={!dirty() || saving() || loading() || body().length > 16_000}>
            {saving() ? 'Saving…' : 'Save notes'}
          </Button>
          <Button type="button" variant="secondary" onClick={() => void reload()} disabled={saving() || loading()}>
            Reload
          </Button>
          <Show when={note()?.revision !== '0'}>
            <Button type="button" variant="ghost" onClick={() => void remove()} disabled={dirty() || saving() || loading()}>
              Delete notes
            </Button>
          </Show>
          <span class="text-xs text-muted" role="status">
            {dirty() ? 'Unsaved changes' : note()?.updatedAt ? 'Saved' : 'Not saved yet'}
          </span>
        </div>
      </Show>
    </section>
  );
}
