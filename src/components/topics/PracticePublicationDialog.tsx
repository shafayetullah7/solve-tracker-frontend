import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { ApiError } from "../../lib/api/errors";
import { createPracticeListsActions, type PracticePublicationPreview } from "../../lib/api/modules/practice-lists.api";
import { useAuth } from "../../lib/auth/context";
import { publicPracticeListPath } from "../../lib/discover/paths";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/FormAlert";

export function PracticePublicationDialog(props: { topicId?: string; onClose: () => void }) {
  const actions = createPracticeListsActions(useAuth().productClient);
  const [preview, setPreview] = createSignal<PracticePublicationPreview>();
  const [description, setDescription] = createSignal("");
  const [topic, setTopic] = createSignal("");
  const [error, setError] = createSignal<string>();
  const [notice, setNotice] = createSignal<string>();
  const [attempt, setAttempt] = createSignal(0);
  const [busy, setBusy] = createSignal(false);
  let lastTopicId: string | undefined;
  let dialog: HTMLDialogElement | undefined;

  createEffect(
    () => [props.topicId, attempt()] as const,
    ([topicId]) => {
      if (!topicId) {
        lastTopicId = undefined;
        if (dialog?.open) dialog.close();
        return;
      }
      if (!dialog?.open) dialog?.showModal();
      const retainDescription = lastTopicId === topicId && Boolean(preview());
      lastTopicId = topicId;
      setPreview(undefined);
      setError(undefined);
      setNotice(undefined);
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void actions.preview(topicId, controller.signal).then(
        (result) => {
          if (controller.signal.aborted) return;
          setPreview(result);
          if (!retainDescription) {
            setDescription(result.description);
            setTopic(result.topic);
          }
        },
        () => { if (!controller.signal.aborted) setError("Could not load the publication preview."); },
      );
    },
  );

  async function changePublication(unpublish = false) {
    const topicId = props.topicId;
    const snapshot = preview();
    if (!topicId || !snapshot || busy()) return;

    setBusy(true);
    setError(undefined);
    setNotice(undefined);
    try {
      if (unpublish) {
        await actions.unpublish(topicId);
        setPreview({ ...snapshot, publishedId: null });
        setNotice("Practice list unpublished.");
      } else {
        const text = description().trim();
        const result = await actions.publish(topicId, { revision: snapshot.revision, description: text, topic: topic().trim() });
        setPreview({ ...snapshot, description: text, topic: topic().trim(), publishedId: result.id });
        setNotice(snapshot.publishedId ? "Published version updated." : "Practice list published.");
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not update the publication.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby="publish-practice-title"
      class="ui-dialog ui-dialog-md z-50 w-full rounded-panel border border-line bg-surface p-6 shadow-panel backdrop:bg-ink/55"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy()) props.onClose();
      }}>
      <h2 id="publish-practice-title" class="text-section font-semibold">Practice list publication</h2>
      <div class="mt-4 space-y-4">
        <Show when={error()}>{(message) => <FormAlert>{message()}</FormAlert>}</Show>
        <Show when={notice()}>{(message) => <FormAlert variant="success">{message()}</FormAlert>}</Show>
        <Show when={!preview() && !error()}><p role="status">Loading preview…</p></Show>
        <Show when={preview()}>
          {(snapshot) => (
            <>
              <p class="text-sm text-muted">Anyone can see this version after publishing. Later changes to your topic require publishing an update.</p>
              <div>
                <h3 class="font-semibold">{snapshot().title}</h3>
                <p class="text-sm text-muted">By {snapshot().author.name} (@{snapshot().author.handle})</p>
              </div>
              <label class="block space-y-1 text-sm font-medium">
                <span>Public topic</span>
                <input class="ui-field w-full" maxlength={100} value={topic()}
                  onInput={(event) => setTopic(event.currentTarget.value)} />
                <span class="block font-normal text-muted">Use a short topic visitors can filter by, such as Binary Search.</span>
              </label>
              <label class="block space-y-1 text-sm font-medium">
                <span>Description</span>
                <textarea class="ui-field w-full" rows={3} maxlength={280} value={description()}
                  onInput={(event) => setDescription(event.currentTarget.value)} />
              </label>
              <Show when={snapshot().hasInvalidLinks}>
                <FormAlert>Remove links containing credentials before publishing.</FormAlert>
              </Show>
              <Show when={snapshot().tooManyProblems}>
                <FormAlert>Remove problems from the topic before publishing a list of up to 500 problems.</FormAlert>
              </Show>
              <Show when={snapshot().problems.length} fallback={<p class="text-sm text-muted">Add a problem to this topic before publishing.</p>}>
                <ol aria-label="Problems in this preview" class="max-h-52 list-decimal space-y-1 overflow-auto rounded-panel border border-line py-3 pl-8 pr-3 text-sm">
                  <For each={snapshot().problems}>{(problem) => <li>
                    <span>{problem.title}</span>
                    <span class="block break-all text-xs text-muted">{problem.url}</span>
                  </li>}</For>
                </ol>
              </Show>
              <Show when={snapshot().publishedId}>
                {(publishedId) => <a class="text-sm text-brand underline" href={publicPracticeListPath(publishedId())}>View published list</a>}
              </Show>
              <div class="flex flex-wrap gap-3">
                <Button disabled={busy() || !snapshot().problems.length || snapshot().tooManyProblems || snapshot().hasInvalidLinks || !topic().trim()} onClick={() => void changePublication()}>
                  {snapshot().publishedId ? "Update published version" : "Publish practice list"}
                </Button>
                <Show when={snapshot().publishedId}>
                  <Button variant="danger" disabled={busy()} onClick={() => void changePublication(true)}>Unpublish</Button>
                </Show>
              </div>
            </>
          )}
        </Show>
        <div class="flex flex-wrap gap-3">
          <Show when={error()}>
            <Button variant="secondary" disabled={busy()} onClick={() => setAttempt((value) => value + 1)}>Refresh preview</Button>
          </Show>
          <Button variant="secondary" disabled={busy()} onClick={props.onClose}>Close</Button>
        </div>
      </div>
    </dialog>
  );
}
