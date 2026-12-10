import { Meta, Title } from "@solidjs/meta";
import { useNavigate, useParams } from "@solidjs/router";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { createLearningGuidesApi, type TreeResponse } from "../../../lib/api/modules/learning-guides.api";
import {
  createLearningOutlineActions, publicLearningOutlinesApi, type OutlineEditor,
  type OutlinePublicationInput, type PublicLearningOutline,
} from "../../../lib/api/modules/learning-outlines.api";
import { useAuth } from "../../../lib/auth/context";
import { publicLearningOutlinePath } from "../../../lib/discover/paths";
import { learningGuidePath, learningOutlineEditPath, learningOutlinePath } from "../../../lib/learning/paths";
import { AppPageContainer } from "../../app/AppPageContainer";
import { WorkspaceContentState } from "../../app/WorkspaceContentState";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { LoadingPlaceholder } from "../../ui/LoadingPlaceholder";
import { LearningPageHeader } from "../LearningPageHeader";
import { LearningOutlineEditor } from "./LearningOutlineEditor";
import { LearningOutlineSnapshot } from "./LearningOutlineSnapshot";

type Loaded = {
  guideId: string;
  editor: OutlineEditor;
  guideTitle?: string;
  tree?: TreeResponse;
  published?: PublicLearningOutline;
};

export function LearningOutlinePage(props: { editing?: boolean }) {
  const params = useParams<{ guideId: string }>();
  const navigate = useNavigate();
  const auth = useAuth();
  const actions = createLearningOutlineActions(auth.productClient);
  const guides = createLearningGuidesApi(auth.productClient);
  const [loaded, setLoaded] = createSignal<Loaded>();
  const [loadError, setLoadError] = createSignal<string>();
  const [mutationError, setMutationError] = createSignal<string>();
  const [retry, setRetry] = createSignal(0);
  const [busy, setBusy] = createSignal(false);
  const [confirmUnpublish, setConfirmUnpublish] = createSignal(false);
  let active = true;
  onCleanup(() => { active = false; });

  const current = () => loaded()?.guideId === params.guideId ? loaded() : undefined;
  const backHref = () => props.editing ? learningOutlinePath(params.guideId) : learningGuidePath(params.guideId);

  async function load(guideId: string, signal: AbortSignal): Promise<Loaded> {
    if (props.editing) {
      const [editor, guide, tree] = await Promise.all([
        actions.editor(guideId, signal), guides.get(guideId, signal), guides.tree(guideId, signal),
      ]);
      return { guideId, editor, guideTitle: guide.title, tree };
    }
    const editor = await actions.editor(guideId, signal);
    if (editor.publishedId) {
      const published = await publicLearningOutlinesApi.detail(editor.publishedId, signal);
      return { guideId, editor, published };
    }
    const tree = editor.previous ? await guides.tree(guideId, signal) : undefined;
    return { guideId, editor, tree };
  }

  createEffect(
    () => [params.guideId, retry()] as const,
    ([guideId]) => {
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      setLoaded(undefined);
      setLoadError(undefined);
      setConfirmUnpublish(false);
      void load(guideId, controller.signal).then(
        (value) => { if (!controller.signal.aborted) setLoaded(value); },
        (cause: unknown) => {
          if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : "Try loading the outline again.");
        },
      );
    },
  );

  async function publish(guideId: string, input: OutlinePublicationInput) {
    if (busy()) return;
    setBusy(true);
    setMutationError(undefined);
    try {
      await actions.publish(guideId, input);
      if (active && params.guideId === guideId) navigate(learningOutlinePath(guideId));
    } catch (cause) {
      if (active && params.guideId === guideId) setMutationError(cause instanceof Error ? cause.message : "Could not publish the outline.");
    } finally {
      if (active) setBusy(false);
    }
  }

  async function unpublish(guideId: string) {
    if (busy()) return;
    setBusy(true);
    setMutationError(undefined);
    try {
      await actions.unpublish(guideId);
      if (active && params.guideId === guideId) setRetry((value) => value + 1);
    } catch (cause) {
      if (active && params.guideId === guideId) setMutationError(cause instanceof Error ? cause.message : "Could not unpublish the outline.");
    } finally {
      if (active) setBusy(false);
    }
  }

  const pageTitle = () => props.editing ? "Edit public outline" : "Public outline";

  return (
    <AppPageContainer layout="wide">
      <Title>{pageTitle()} — Practice</Title>
      <Meta name="robots" content="noindex" />
      <LearningPageHeader class="mb-8" eyebrow="Study guide" title={pageTitle()}
        backHref={backHref()} backLabel={props.editing ? "Public outline" : "Guide overview"}
        description="Share a short outline of your guide. Lessons, notes, assessments, and progress stay private." />
      <Show when={loadError()}>{(message) => (
        <WorkspaceContentState kind="error" title="Could not load the outline" description={message()}
          actions={<Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button>} />
      )}</Show>
      <Show when={!current() && !loadError()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={current()} keyed>{(data) => (
        <Show when={props.editing && data.tree} fallback={
          <div class="max-w-3xl space-y-5">
            <Show when={mutationError()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
            <Show when={data.published} fallback={
              <Show when={data.editor.previous} fallback={
                <WorkspaceContentState title="No public outline yet"
                  description="Create an outline with the topic, goal, and step titles you want to share."
                  actions={<a class="ui-button" data-variant="primary" href={learningOutlineEditPath(data.guideId)}>Create outline</a>} />
              }>{(previous) => (
                <>
                  <p class="font-medium">Unpublished</p>
                  <p class="text-sm text-muted">Visitors can no longer open this outline. You can review and republish it from the editor.</p>
                  <LearningOutlineSnapshot title={previous().title} topic={previous().topic} author={data.editor.author}
                    goal={previous().goal} resources={previous().resources}
                    milestones={previous().milestoneIds.flatMap((id) => data.tree?.nodes.find((node) => node.id === id)?.title ?? [])} />
                  <a class="ui-button" data-variant="primary" href={learningOutlineEditPath(data.guideId)}>Edit outline</a>
                </>
              )}</Show>
            }>{(outline) => (
              <>
                <div class="flex flex-wrap items-center gap-2">
                  <span class="rounded-full bg-success-soft px-3 py-1 text-sm font-medium text-success">Published</span>
                  <a class="ui-button" data-variant="primary" href={learningOutlineEditPath(data.guideId)}>Edit outline</a>
                  <a class="ui-button" data-variant="secondary" href={publicLearningOutlinePath(outline().id)}>Open public page</a>
                </div>
                <LearningOutlineSnapshot title={outline().title} topic={outline().topicKey} author={outline().author}
                  goal={outline().goal} milestones={outline().milestones} resources={outline().resources} />
                <Show when={confirmUnpublish()} fallback={<Button variant="ghost" onClick={() => setConfirmUnpublish(true)}>Unpublish outline</Button>}>
                  <section class="space-y-3 rounded-panel border border-line bg-surface p-4" aria-label="Unpublish outline">
                    <p>Remove this outline from the public catalog and close its public page?</p>
                    <div class="flex flex-wrap gap-2">
                      <Button variant="danger" disabled={busy()} onClick={() => void unpublish(data.guideId)}>
                        {busy() ? "Unpublishing…" : "Confirm unpublish"}
                      </Button>
                      <Button variant="secondary" disabled={busy()} onClick={() => setConfirmUnpublish(false)}>Cancel</Button>
                    </div>
                  </section>
                </Show>
              </>
            )}</Show>
          </div>
        }>{(tree) => (
          <LearningOutlineEditor editor={data.editor} guideTitle={data.guideTitle ?? ""} tree={tree()}
            backHref={backHref()} busy={busy()} error={mutationError()} onPublish={(input) => void publish(data.guideId, input)} />
        )}</Show>
      )}</Show>
    </AppPageContainer>
  );
}
