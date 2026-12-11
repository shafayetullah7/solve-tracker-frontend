import { Meta, Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import {
  createStudyGuidePublicationApi, publishedStudyGuideImageUrl, publishedStudyGuidesApi,
  type PublicationEditor, type PublicationLesson, type PublicationPreview, type PublishedStudyGuide,
} from "../../../lib/api/modules/study-guide-publications.api";
import { publicStudyGuidePath } from "../../../lib/discover/paths";
import { useAuth } from "../../../lib/auth/context";
import { learningGuidePath, learningOutlinePath } from "../../../lib/learning/paths";
import { AppPageContainer } from "../../app/AppPageContainer";
import { WorkspaceContentState } from "../../app/WorkspaceContentState";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { LoadingPlaceholder } from "../../ui/LoadingPlaceholder";
import { BlockList } from "../blocks/BlockViews";
import { learningImageUrl } from "../blocks/LearningImageBlock";
import { LearningPageHeader } from "../LearningPageHeader";
import { PublicationCurriculum } from "./PublicationCurriculum";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Try again in a moment.";
}

export function StudyGuidePublicationPage() {
  const params = useParams<{ guideId: string }>();
  const api = createStudyGuidePublicationApi(useAuth().productClient);
  const [loaded, setLoaded] = createSignal<{ id: string; editor: PublicationEditor }>();
  const [error, setError] = createSignal("");
  const [retry, setRetry] = createSignal(0);
  createEffect(() => [params.guideId, retry()] as const, ([id]) => {
    const request = new AbortController();
    onCleanup(() => request.abort());
    setLoaded(undefined);
    setError("");
    void api.editor(id, request.signal).then(
      (editor) => { if (!request.signal.aborted) setLoaded({ id, editor }); },
      (cause: unknown) => { if (!request.signal.aborted) setError(errorMessage(cause)); },
    );
  });
  return (
    <AppPageContainer layout="wide">
      <Title>Guide publication — Practice</Title>
      <Meta name="robots" content="noindex" />
      <LearningPageHeader class="mb-8" title="Guide publication" backHref={learningGuidePath(params.guideId)}
        backLabel="Guide overview" description="Share the full curriculum and lesson content with anyone." />
      <Show when={error()}>
        {(message) => <WorkspaceContentState kind="error" title="Could not load publication" description={message()}
          actions={<Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button>} />}
      </Show>
      <Show when={!loaded() && !error()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={loaded()?.id === params.guideId ? loaded() : undefined} keyed>
        {(data) => <PublicationEditorView guideId={data.id} editor={data.editor} api={api} />}
      </Show>
    </AppPageContainer>
  );
}

type ViewProps = {
  guideId: string;
  editor: PublicationEditor;
  api: ReturnType<typeof createStudyGuidePublicationApi>;
};

function PublicationEditorView(props: ViewProps) {
  const [publication, setPublication] = createSignal(() => props.editor.publication);
  const [title, setTitle] = createSignal(() => props.editor.title);
  const [topic, setTopic] = createSignal(() => props.editor.topic);
  const [description, setDescription] = createSignal(() => props.editor.description);
  const [editing, setEditing] = createSignal(() => !props.editor.publication?.publishedAt);
  const [preview, setPreview] = createSignal<PublicationPreview>();
  const [live, setLive] = createSignal<PublishedStudyGuide>();
  const [liveLesson, setLiveLesson] = createSignal<PublicationLesson>();
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [notice, setNotice] = createSignal("");
  const [confirm, setConfirm] = createSignal(false);
  const request = new AbortController();
  onCleanup(() => request.abort());
  const metadata = () => ({ title: title().trim(), topic: topic().trim(), description: description().trim() });

  async function run(work: () => Promise<void>) {
    if (busy()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await work();
    } catch (cause) {
      if (!request.signal.aborted) setError(errorMessage(cause));
    } finally {
      if (!request.signal.aborted) setBusy(false);
    }
  }

  function viewPublished() {
    const id = publication()?.id;
    if (!id) return;
    void run(async () => {
      const edition = await publishedStudyGuidesApi.detail(id, request.signal);
      setLive(edition);
      setLiveLesson(undefined);
      setEditing(false);
    });
  }

  function previewEdition(lessonId?: string) {
    const input = { ...metadata(), lessonId };
    const { api, guideId } = props;
    const fingerprint = preview()?.fingerprint;
    void run(async () => {
      const next = await api.preview(guideId, input, request.signal);
      if (lessonId && fingerprint !== next.fingerprint) {
        setNotice("The source changed. You’re now previewing the latest content.");
      }
      setPreview((previous) => previous?.fingerprint === next.fingerprint
        ? { ...next, curriculum: previous.curriculum } : next);
    });
  }

  function publish() {
    const current = preview();
    if (!current) return;
    const input = { ...metadata(), fingerprint: current.fingerprint };
    const { api, guideId } = props;
    void run(async () => {
      const next = await api.publish(guideId, input, request.signal);
      setPublication(next);
      setPreview(undefined);
      setLive(undefined);
      setEditing(false);
      setNotice("Your full guide is published.");
    });
  }

  function unpublish() {
    const { api, guideId } = props;
    void run(async () => {
      await api.unpublish(guideId, request.signal);
      setPublication((entry) => entry ? { ...entry, publishedAt: null } : null);
      setConfirm(false);
      setLive(undefined);
      setPreview(undefined);
      setEditing(true);
      setNotice("The full guide is unpublished.");
    });
  }

  const selectedLesson = () => editing() ? preview()?.lesson : liveLesson();
  const curriculum = () => editing() ? preview()?.curriculum : live()?.curriculum;
  function selectLesson(id: string) {
    if (editing()) {
      previewEdition(id);
      return;
    }
    const publicationId = live()?.id;
    if (!publicationId) return;
    void run(async () => {
      setLiveLesson(await publishedStudyGuidesApi.lesson(publicationId, id, request.signal));
    });
  }
  function imageUrl(blockId: string) {
    if (!editing()) {
      const id = live()?.id;
      return id ? publishedStudyGuideImageUrl(id, blockId) : undefined;
    }
    const image = preview()?.previewImages.find((entry) => entry.blockId === blockId);
    return image ? learningImageUrl(props.guideId, image.mediaId) : undefined;
  }

  return (
    <div class="min-w-0 space-y-6">
      <div class="flex flex-wrap items-center gap-3">
        <p class="font-semibold">{publication()?.publishedAt ? `Published · Edition ${publication()?.edition}` : "Private"}</p>
        <Show when={publication()?.publishedAt}>
          <Button variant="secondary" disabled={busy()} onClick={viewPublished}>View published edition</Button>
          <a class="ui-button" data-variant="secondary" href={publicStudyGuidePath(publication()!.id)}>Open public guide</a>
          <Show when={!editing()}>
            <Button variant="primary" disabled={busy()} onClick={() => { setEditing(true); setConfirm(false); }}>Prepare update</Button>
          </Show>
          <Button variant="ghost" disabled={busy()} onClick={() => setConfirm(true)}>Unpublish</Button>
        </Show>
        <a class="text-sm text-brand underline" href={learningOutlinePath(props.guideId)}>Manage legacy outline</a>
      </div>
      <Show when={error()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
      <Show when={notice()}>{(message) => <p role="status" class="text-sm text-muted">{message()}</p>}</Show>
      <Show when={confirm()}>
        <section class="max-w-2xl space-y-3 rounded-panel border border-line bg-surface p-4" aria-label="Unpublish guide">
          <p>Remove the full guide from public access? Any separately published outline will stay available.</p>
          <div class="flex flex-wrap gap-2">
            <Button variant="danger" disabled={busy()} onClick={unpublish}>Confirm unpublish</Button>
            <Button variant="secondary" disabled={busy()} onClick={() => setConfirm(false)}>Cancel</Button>
          </div>
        </section>
      </Show>
      <Show when={editing()}>
        <form class="max-w-2xl space-y-4 rounded-panel border border-line bg-surface p-5"
          onSubmit={(event) => { event.preventDefault(); previewEdition(); }}>
          <h2 class="text-lg font-semibold">Public guide details</h2>
          <p class="text-sm text-muted">Readers can open every lesson, including published assessment questions. Your notes, progress, submissions, and answer keys stay private.</p>
          <fieldset class="min-w-0 space-y-4" disabled={busy()}>
            <div class="space-y-1">
              <label for="publication-title" class="block font-medium">Title (required)</label>
              <input id="publication-title" aria-describedby="publication-title-hint" class="ui-field w-full"
                required maxlength={200} value={title()}
                onInput={(event) => { setTitle(event.currentTarget.value); setPreview(undefined); }} />
              <p id="publication-title-hint" class="text-sm text-muted">The name readers see when they open the guide.</p>
            </div>
            <div class="space-y-1">
              <label for="publication-topic" class="block font-medium">Topic (required)</label>
              <input id="publication-topic" aria-describedby="publication-topic-hint" class="ui-field w-full"
                required maxlength={80} value={topic()}
                onInput={(event) => { setTopic(event.currentTarget.value); setPreview(undefined); }} placeholder="For example, Embedded Rust" />
              <p id="publication-topic-hint" class="text-sm text-muted">The subject readers can use to find the guide.</p>
            </div>
            <div class="space-y-1">
              <label for="publication-description" class="block font-medium">Description (optional)</label>
              <textarea id="publication-description" aria-describedby="publication-description-hint" class="ui-field min-h-24 w-full"
                maxlength={2000} value={description()}
                onInput={(event) => { setDescription(event.currentTarget.value); setPreview(undefined); }} />
              <p id="publication-description-hint" class="text-sm text-muted">Describe what readers will learn and any prerequisites.</p>
            </div>
            <Button type="submit" disabled={!title().trim() || !topic().trim()}>Preview full guide</Button>
          </fieldset>
        </form>
      </Show>
      <Show when={curriculum()}>{(nodes) => (
        <section class="space-y-4" aria-label={editing() ? "Publication preview" : "Published edition"}>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-xl font-semibold">{editing() ? "Preview full guide" : live()?.title}</h2>
            <Show when={editing()}>
              <Button disabled={busy()} onClick={publish}>{publication()?.publishedAt ? "Publish update" : "Publish full guide"}</Button>
            </Show>
          </div>
          <div class="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2fr)]">
            <PublicationCurriculum curriculum={nodes()} selected={selectedLesson()?.id} busy={busy()} onSelect={selectLesson} />
            <article class="min-w-0 space-y-4 rounded-panel border border-line bg-surface p-5" aria-busy={busy() ? "true" : "false"}>
              <Show when={selectedLesson()} fallback={<p class="text-muted">Choose a lesson to read it.</p>}>
                {(lesson) => <>
                  <h3 class="break-words text-lg font-semibold">{lesson().title}</h3>
                  <BlockList blocks={lesson().blocks} publishedImageUrl={imageUrl} />
                </>}
              </Show>
            </article>
          </div>
        </section>
      )}</Show>
      <Show when={busy()}><p role="status" class="text-sm text-muted">Working…</p></Show>
    </div>
  );
}
