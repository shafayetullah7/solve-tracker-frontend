import { createMemo, createSignal, For, Show, untrack } from "solid-js";
import type { TreeResponse } from "../../../lib/api/modules/learning-guides.api";
import type { OutlineEditor, OutlinePublicationInput } from "../../../lib/api/modules/learning-outlines.api";
import { focusFirstInvalid } from "../../../lib/forms/focus-first-invalid";
import { safeLearningExternalHref } from "../../../lib/learning/safe-external-url";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { FormField, formFieldControlAttrs } from "../../ui/FormField";
import { LearningOutlineSnapshot } from "./LearningOutlineSnapshot";

const MAX_MILESTONES = 8;
const MAX_RESOURCES = 6;
const VISIBLE_STEPS = 8;
const titleHint = "The headline visitors see on your outline. You can shorten it without renaming the private guide.";
const topicHint = "The subject people can filter by in Learning Outlines. For example, Embedded systems.";
const goalHint = "Tell readers what they’ll be able to do. For example, Build and debug a small embedded Rust project.";
const resourceHint = "Add up to six public links readers can use, such as documentation or tutorials. Enter one URL per line.";

type Field = "title" | "topic" | "goal" | "milestones" | "resources";

export function LearningOutlineEditor(props: {
  editor: OutlineEditor;
  guideTitle: string;
  tree: TreeResponse;
  backHref: string;
  busy: boolean;
  error?: string;
  onPublish: (input: OutlinePublicationInput) => void;
}) {
  const previous = untrack(() => props.editor.previous);
  const [title, setTitle] = createSignal(previous?.title ?? untrack(() => props.guideTitle));
  const [topic, setTopic] = createSignal(previous?.topic ?? "");
  const [goal, setGoal] = createSignal(previous?.goal ?? "");
  const [selected, setSelected] = createSignal(previous?.milestoneIds ?? []);
  const [resources, setResources] = createSignal(previous?.resources.join("\n") ?? "");
  const [search, setSearch] = createSignal("");
  const [visibleSteps, setVisibleSteps] = createSignal(VISIBLE_STEPS);
  const [errors, setErrors] = createSignal<Partial<Record<Field, string>>>({});
  const [review, setReview] = createSignal<{ input: OutlinePublicationInput; milestones: string[] }>();
  let reviewHeading: HTMLHeadingElement | undefined;
  let titleField: HTMLInputElement | undefined;

  const steps = createMemo(() => new Map(props.tree.nodes.map((node) => [node.id, node])));
  const chosen = createMemo(() => selected().flatMap((id) => steps().get(id) ?? []));
  const parentTitle = (parentId: string | null) => parentId ? steps().get(parentId)?.title : undefined;
  const matching = createMemo(() => {
    const picked = new Set(selected());
    const query = search().trim().toLowerCase();
    return props.tree.nodes.filter((node) => !picked.has(node.id) &&
      `${node.title} ${parentTitle(node.parentId) ?? ""}`.toLowerCase().includes(query));
  });

  function update(field: Field, change: () => void) {
    change();
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function prepareReview(event: SubmitEvent) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    const milestoneList = chosen();
    const urls = [...new Set(resources().split("\n").map((line) => line.trim()).filter(Boolean))];
    const validation: Partial<Record<Field, string>> = {};
    if (!title().trim()) validation.title = "Enter a public title.";
    if (!topic().trim()) validation.topic = "Enter a topic.";
    if (!goal().trim()) validation.goal = "Describe the learning goal.";
    if (!milestoneList.length) validation.milestones = "Choose at least one guide step.";
    if (urls.length > MAX_RESOURCES || urls.some((url) => !safeLearningExternalHref(url))) {
      validation.resources = "Enter up to six valid HTTP or HTTPS links without sign-in credentials.";
    }
    setErrors(validation);
    if (Object.keys(validation).length) {
      requestAnimationFrame(() => {
        focusFirstInvalid(form);
        form.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: "center" });
      });
      return;
    }
    setReview({
      input: {
        title: title().trim(), topic: topic().trim(), goal: goal().trim(),
        milestoneIds: milestoneList.map(({ id }) => id), resources: urls,
        expectedStructureRevision: props.tree.structureRevision,
      },
      milestones: milestoneList.map(({ title }) => title),
    });
    requestAnimationFrame(() => reviewHeading?.focus());
  }

  return (
    <div class="max-w-3xl space-y-5">
      <Show when={review()} fallback={
        <form class="space-y-5" onSubmit={prepareReview} novalidate>
          <section class="space-y-5 rounded-panel border border-line bg-surface p-5 sm:p-6" aria-labelledby="outline-details">
            <h2 id="outline-details" class="text-section font-semibold">What people will see</h2>
            <FormField id="outline-title" label="Public title" required hint={titleHint} error={errors().title}>
              <input ref={titleField} class="ui-field w-full" maxlength={200} value={title()}
                {...formFieldControlAttrs({ id: "outline-title", required: true, hint: titleHint, error: errors().title })}
                onInput={(event) => update("title", () => setTitle(event.currentTarget.value))} />
            </FormField>
            <FormField id="outline-topic" label="Topic" required hint={topicHint} error={errors().topic}>
              <input class="ui-field w-full" maxlength={100} value={topic()}
                {...formFieldControlAttrs({ id: "outline-topic", required: true, hint: topicHint, error: errors().topic })}
                onInput={(event) => update("topic", () => setTopic(event.currentTarget.value))} />
            </FormField>
            <FormField id="outline-goal" label="Learning goal" required hint={goalHint} error={errors().goal}>
              <textarea class="ui-field w-full" maxlength={600} rows={3} value={goal()}
                {...formFieldControlAttrs({ id: "outline-goal", required: true, hint: goalHint, error: errors().goal })}
                onInput={(event) => update("goal", () => setGoal(event.currentTarget.value))} />
            </FormField>
          </section>

          <fieldset class="min-w-0 space-y-4 rounded-panel border border-line bg-surface p-5 sm:p-6">
            <legend class="px-2 text-section font-semibold">Milestones <span class="text-sm font-normal text-muted">(required)</span></legend>
            <p class="text-sm text-muted">Pick 1–8 guide steps that explain the path. Visitors see the titles in the order you add them.</p>
            <Show when={previous && previous.milestoneIds.some((id) => !steps().has(id))}>
              <p class="text-sm text-muted">Some previously selected steps were removed from the guide. Review your selections before publishing.</p>
            </Show>
            <p class="text-sm font-medium" role="status">{chosen().length} of {MAX_MILESTONES} selected</p>
            <Show when={chosen().length}>
              <ol class="ml-5 list-decimal space-y-2 text-sm">
                <For each={chosen()}>{(step) => (
                  <li class="wrap-anywhere">
                    <span>{step.title}</span>{" "}
                    <button class="min-h-11 px-2 text-brand underline" type="button" aria-label={`Remove ${step.title}`}
                      onClick={() => update("milestones", () => setSelected((ids) => ids.filter((id) => id !== step.id)))}>Remove</button>
                  </li>
                )}</For>
              </ol>
            </Show>
            <FormField id="outline-step-search" label="Find a guide step" error={errors().milestones}>
              <input class="ui-field w-full" type="search" value={search()}
                {...formFieldControlAttrs({ id: "outline-step-search", error: errors().milestones })}
                onInput={(event) => { setSearch(event.currentTarget.value); setVisibleSteps(VISIBLE_STEPS); }} />
            </FormField>
            <Show when={matching().length} fallback={<p class="text-sm text-muted">{props.tree.nodes.length ? "No steps match this search." : "Add a step to your guide before choosing milestones."}</p>}>
              <ul class="divide-y divide-line text-sm">
                <For each={matching().slice(0, visibleSteps())}>{(step) => (
                  <li>
                    <button type="button" class="min-h-11 w-full rounded-control px-2 py-2 text-left font-medium text-brand wrap-anywhere hover:bg-surface-muted disabled:opacity-50"
                      disabled={chosen().length >= MAX_MILESTONES}
                      onClick={() => update("milestones", () => setSelected((ids) => [...ids, step.id]))}>
                      Add {step.title}
                      <Show when={parentTitle(step.parentId)}>{(parent) => <span class="block text-xs font-normal text-muted">{parent()}</span>}</Show>
                    </button>
                  </li>
                )}</For>
              </ul>
            </Show>
            <Show when={matching().length > visibleSteps()}>
              <Button variant="secondary" onClick={() => setVisibleSteps((count) => count + VISIBLE_STEPS)}>Show more steps</Button>
            </Show>
          </fieldset>

          <section class="rounded-panel border border-line bg-surface p-5 sm:p-6">
            <FormField id="outline-resources" label="Resource links (optional)" hint={resourceHint} error={errors().resources}>
              <textarea class="ui-field w-full" rows={3} maxlength={12294} value={resources()}
                {...formFieldControlAttrs({ id: "outline-resources", hint: resourceHint, error: errors().resources })}
                onInput={(event) => update("resources", () => setResources(event.currentTarget.value))} />
            </FormField>
          </section>
          <div class="flex flex-wrap gap-2">
            <Button type="submit">Review outline</Button>
            <a class="ui-button" data-variant="secondary" href={props.backHref}>Cancel</a>
          </div>
        </form>
      }>{(draft) => (
        <section class="space-y-4">
          <h2 ref={reviewHeading} tabindex="-1" class="text-section font-semibold">Public preview</h2>
          <p class="text-sm text-muted">Review what visitors will see before you publish.</p>
          <LearningOutlineSnapshot title={draft().input.title} topic={draft().input.topic.toLowerCase()}
            author={props.editor.author} goal={draft().input.goal} milestones={draft().milestones} resources={draft().input.resources} />
          <Show when={props.error}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
          <div class="flex flex-wrap gap-2">
            <Button disabled={props.busy} onClick={() => props.onPublish(draft().input)}>
              {props.busy ? "Publishing…" : props.editor.publishedId ? "Update published outline" : "Publish outline"}
            </Button>
            <Button variant="secondary" disabled={props.busy} onClick={() => {
              setReview(undefined);
              requestAnimationFrame(() => titleField?.focus());
            }}>Back to editing</Button>
          </div>
        </section>
      )}</Show>
    </div>
  );
}
