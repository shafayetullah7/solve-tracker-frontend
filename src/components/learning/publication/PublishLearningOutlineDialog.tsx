import { createEffect, createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { createLearningOutlineActions, type OutlinePublicationInput } from "../../../lib/api/modules/learning-outlines.api";
import { useAuth } from "../../../lib/auth/context";
import { publicLearningOutlinePath } from "../../../lib/discover/paths";
import { safeLearningExternalHref } from "../../../lib/learning/safe-external-url";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { LearningOutlineBody } from "./LearningOutlineBody";

type Milestone = { id: string; title: string };
const MAX_MILESTONES = 8;
const MAX_RESOURCES = 6;

export function PublishLearningOutlineDialog(props: {
  open: boolean;
  guideId: string;
  guideTitle: string;
  structureRevision: string;
  steps: Milestone[];
  onClose: () => void;
}) {
  const actions = createLearningOutlineActions(useAuth().productClient);
  const [author, setAuthor] = createSignal<{ name: string; handle: string }>();
  const [publishedId, setPublishedId] = createSignal<string | null>(null);
  const [title, setTitle] = createSignal("");
  const [goal, setGoal] = createSignal("");
  const [topic, setTopic] = createSignal("");
  const [selected, setSelected] = createSignal<string[]>([]);
  const [resources, setResources] = createSignal("");
  const [search, setSearch] = createSignal("");
  const [review, setReview] = createSignal<{ input: OutlinePublicationInput; milestones: string[] }>();
  const [error, setError] = createSignal<string>();
  const [notice, setNotice] = createSignal<string>();
  const [retry, setRetry] = createSignal(0);
  const [busy, setBusy] = createSignal(false);
  let dialog: HTMLDialogElement | undefined;

  const stepsById = createMemo(() => new Map(props.steps.map((step) => [step.id, step])));
  const chosen = createMemo(() => selected().flatMap((id) => {
    const step = stepsById().get(id);
    return step ? [step] : [];
  }));
  const matchingSteps = createMemo(() => {
    const query = search().trim().toLowerCase();
    const picked = new Set(selected());
    return props.steps.filter((step) => !picked.has(step.id) && step.title.toLowerCase().includes(query));
  });

  createEffect(
    () => [props.open, props.guideId, retry()] as const,
    ([open, id]) => {
      if (!open) {
        if (dialog?.open) dialog.close();
        return;
      }
      if (!dialog?.open) dialog?.showModal();
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      setAuthor(undefined);
      setReview(undefined);
      setError(undefined);
      setNotice(undefined);
      setSearch("");
      void actions.editor(id, controller.signal).then((state) => {
        if (controller.signal.aborted) return;
        const previous = state.previous;
        setPublishedId(state.publishedId);
        setTitle(previous?.title ?? props.guideTitle);
        setGoal(previous?.goal ?? "");
        setTopic(previous?.topic ?? "");
        setSelected(previous?.milestoneIds.filter((id) => stepsById().has(id)) ?? []);
        setResources(previous?.resources.join("\n") ?? "");
        setAuthor(state.author);
      }, () => {
        if (!controller.signal.aborted) setError("Could not load the outline editor.");
      });
    },
  );

  function prepareReview(event: SubmitEvent) {
    event.preventDefault();
    setError(undefined);
    setNotice(undefined);
    const milestones = chosen();
    if (!title().trim() || !topic().trim() || !goal().trim() || !milestones.length) {
      setError("Enter a title, topic, and goal, then choose at least one milestone.");
      return;
    }
    const urls = [...new Set(resources().split("\n").map((line) => line.trim()).filter(Boolean))];
    if (urls.length > MAX_RESOURCES || urls.some((url) => !safeLearningExternalHref(url))) {
      setError("Enter up to six HTTP or HTTPS resource URLs, one per line, without credentials.");
      return;
    }
    setReview({
      input: {
        title: title().trim(),
        goal: goal().trim(),
        topic: topic().trim(),
        milestoneIds: milestones.map(({ id }) => id),
        resources: urls,
        expectedStructureRevision: props.structureRevision,
      },
      milestones: milestones.map(({ title }) => title),
    });
    queueMicrotask(() => dialog?.querySelector<HTMLElement>("[data-outline-review]")?.focus());
  }

  async function publish() {
    const approved = review();
    if (!approved || busy()) return;
    setBusy(true);
    setError(undefined);
    try {
      const saved = await actions.publish(props.guideId, approved.input);
      setNotice(publishedId() ? "Published outline updated." : "Learning outline published.");
      setPublishedId(saved.id);
      setReview(undefined);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not publish the outline.");
    } finally {
      setBusy(false);
    }
  }

  async function unpublish() {
    if (!publishedId() || busy()) return;
    setBusy(true);
    setError(undefined);
    try {
      await actions.unpublish(props.guideId);
      setPublishedId(null);
      setNotice("Learning outline unpublished.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not unpublish the outline.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Learning outline publication"
      aria-busy={busy() ? "true" : undefined}
      class="ui-dialog ui-dialog-md z-50 w-full rounded-panel border border-line bg-surface p-6 shadow-panel backdrop:bg-ink/55"
      onCancel={(event) => { event.preventDefault(); if (!busy()) props.onClose(); }}
    >
      <div class="space-y-4">
        <h2 class="text-section font-semibold">Learning outline publication</h2>
        <Show when={error()}>{(message) => <FormAlert>{message()}</FormAlert>}</Show>
        <Show when={notice()}>{(message) => <FormAlert variant="success">{message()}</FormAlert>}</Show>
        <Show when={!author() && !error()}><p role="status">Loading editor…</p></Show>
        <Show when={author()}>
          {(by) => (
            <Show when={review()} fallback={
              <form class="space-y-4" onSubmit={prepareReview}>
                <p class="text-sm text-muted">Choose step titles to share as milestones. Your guide content, notes, assessments, and progress stay private.</p>
                <label class="block space-y-1 text-sm font-medium">
                  <span>Public title</span>
                  <input class="ui-field w-full" required maxlength={200} value={title()} onInput={(e) => setTitle(e.currentTarget.value)} />
                </label>
                <label class="block space-y-1 text-sm font-medium">
                  <span>Public topic</span>
                  <input class="ui-field w-full" required maxlength={100} value={topic()} placeholder="For example, Rust"
                    onInput={(e) => setTopic(e.currentTarget.value)} />
                </label>
                <label class="block space-y-1 text-sm font-medium">
                  <span>Learning goal</span>
                  <textarea class="ui-field w-full" required maxlength={600} rows={3} value={goal()} onInput={(e) => setGoal(e.currentTarget.value)} />
                </label>
                <fieldset class="space-y-2">
                  <legend class="text-sm font-semibold">Milestones ({chosen().length}/{MAX_MILESTONES})</legend>
                  <Show when={chosen().length}>
                    <ol class="ml-5 list-decimal space-y-1 text-sm">
                      <For each={chosen()}>{(step) => <li class="break-words">
                        {step.title} <button class="text-brand underline" type="button" aria-label={`Remove ${step.title}`}
                          onClick={() => setSelected((ids) => ids.filter((id) => id !== step.id))}>Remove</button>
                      </li>}</For>
                    </ol>
                  </Show>
                  <label class="block space-y-1 text-sm font-medium">
                    <span>Find a guide step</span>
                    <input class="ui-field w-full" type="search" value={search()} onInput={(e) => setSearch(e.currentTarget.value)} />
                  </label>
                  <ul class="max-h-40 space-y-1 overflow-auto text-sm">
                    <For each={matchingSteps().slice(0, 30)} fallback={<li class="text-muted">No steps to add.</li>}>
                      {(step) => <li><Button type="button" variant="ghost" disabled={chosen().length >= MAX_MILESTONES}
                        onClick={() => setSelected((ids) => [...ids, step.id])}>Add {step.title}</Button></li>}
                    </For>
                  </ul>
                  <Show when={matchingSteps().length > 30}><p class="text-xs text-muted">Search to narrow the list.</p></Show>
                </fieldset>
                <label class="block space-y-1 text-sm font-medium">
                  <span>Resource links (optional)</span>
                  <textarea class="ui-field w-full" rows={3} maxlength={12294} placeholder="One URL per line, up to six"
                    value={resources()} onInput={(e) => setResources(e.currentTarget.value)} />
                </label>
                <Show when={publishedId()}>{(id) => <a class="inline-block text-sm text-brand underline" href={publicLearningOutlinePath(id())}>View published outline</a>}</Show>
                <div class="flex flex-wrap gap-2">
                  <Button type="submit" disabled={busy()}>Review outline</Button>
                  <Show when={publishedId()}><Button type="button" variant="danger" disabled={busy()} onClick={() => void unpublish()}>Unpublish</Button></Show>
                </div>
              </form>
            }>
              {(draft) => (
                <div class="space-y-4">
                  <h3 data-outline-review tabindex="-1" class="text-sm font-semibold">Public preview</h3>
                  <div class="space-y-3 rounded-panel border border-line bg-surface-muted p-4">
                    <p class="break-words text-lg font-semibold">{draft().input.title}</p>
                    <p class="break-words text-sm text-muted">By {by().name} (@{by().handle}) · {draft().input.topic.toLowerCase()}</p>
                    <LearningOutlineBody goal={draft().input.goal} milestones={draft().milestones} resources={draft().input.resources} />
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <Button disabled={busy()} onClick={() => void publish()}>
                      {busy() ? "Publishing…" : publishedId() ? "Update published outline" : "Publish outline"}
                    </Button>
                    <Button variant="secondary" disabled={busy()} onClick={() => { setReview(undefined); setError(undefined); }}>Back to editing</Button>
                  </div>
                </div>
              )}
            </Show>
          )}
        </Show>
        <div class="flex flex-wrap gap-2">
          <Show when={!author() && error()}><Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button></Show>
          <Button variant="secondary" disabled={busy()} onClick={props.onClose}>Close</Button>
        </div>
      </div>
    </dialog>
  );
}
