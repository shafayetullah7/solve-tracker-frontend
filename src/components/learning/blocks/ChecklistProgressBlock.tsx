import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js';
import type { ApiClient } from '../../../lib/api/client';
import { createLearningChecklistProgressApi } from '../../../lib/api/modules/learning-checklist-progress.api';

type Item = { id: string; label: string };

export function ChecklistProgressBlock(props: {
  guideId: string; nodeId: string; contentRevision: string;
  items: readonly Item[]; client: ApiClient;
}) {
  const api = createMemo(() => createLearningChecklistProgressApi(props.client));
  const [checked, setChecked] = createSignal<ReadonlySet<string>>(new Set());
  const [loading, setLoading] = createSignal(true);
  const [pending, setPending] = createSignal<string>();
  const [error, setError] = createSignal('');
  const [retry, setRetry] = createSignal(0);
  let active = true;
  onCleanup(() => { active = false; });

  createEffect(
    () => [props.guideId, props.nodeId, props.contentRevision, props.client, retry()] as const,
    ([guideId, nodeId]) => {
      const controller = new AbortController();
      setChecked(new Set<string>());
      setLoading(true);
      setError('');
      void api().get(guideId, nodeId, controller.signal).then(ids => {
        if (!controller.signal.aborted) setChecked(new Set(ids));
      }).catch((cause: unknown) => {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : 'Unable to load checklist progress.');
      }).finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
      onCleanup(() => controller.abort());
    },
  );

  async function toggle(itemId: string, complete: boolean) {
    if (loading() || pending() !== undefined) return;
    const guideId = props.guideId;
    const nodeId = props.nodeId;
    const revision = props.contentRevision;
    setPending(itemId);
    setError('');
    try {
      await api().set(guideId, nodeId, itemId, complete, revision);
      if (!active || props.guideId !== guideId || props.nodeId !== nodeId ||
        props.contentRevision !== revision) return;
      setChecked(previous => {
        const next = new Set(previous);
        if (complete) next.add(itemId);
        else next.delete(itemId);
        return next;
      });
    } catch (cause) {
      if (active && props.guideId === guideId && props.nodeId === nodeId)
        setError((cause instanceof Error ? cause.message : 'Could not save checklist progress.') +
          ' Your displayed selection has not changed.');
    } finally {
      if (active) setPending(undefined);
    }
  }

  return (
    <section class="study-activity space-y-3" aria-label="Trackable checklist">
      <div class="flex flex-wrap items-baseline justify-between gap-2">
        <h2 class="text-base font-semibold">Checklist</h2>
        <span class="text-xs text-muted">
          {props.items.filter(item => checked().has(item.id)).length} of {props.items.length} completed
        </span>
      </div>
      <p class="text-xs text-muted">Your checkmarks are private and do not automatically complete this step.</p>
      <Show when={error()}>{value =>
        <div role="alert" class="flex flex-wrap items-center gap-2 text-sm text-danger">
          <span>{value()}</span>
          <button class="ui-button" type="button" data-variant="secondary"
            disabled={Boolean(pending())} onClick={() => setRetry(value => value + 1)}>Reload</button>
        </div>}
      </Show>
      <Show when={loading()}><p class="text-xs text-muted" role="status">Loading checklist…</p></Show>
      <ul class="space-y-2">
        <For each={props.items}>{item =>
          <li>
            <label class="flex cursor-pointer items-start gap-3 text-body leading-relaxed text-ink">
              <input type="checkbox" class="mt-1"
                aria-label={item.label} checked={checked().has(item.id)}
                disabled={loading() || pending() !== undefined || Boolean(error())}
                onChange={event => {
                  const next = event.currentTarget.checked;
                  // Do not leave the native checkbox visually toggled before
                  // the server acknowledges the private persisted state.
                  event.currentTarget.checked = checked().has(item.id);
                  void toggle(item.id, next);
                }} />
              <span class="min-w-0 break-words">{item.label}</span>
            </label>
          </li>
        }</For>
      </ul>
    </section>
  );
}
