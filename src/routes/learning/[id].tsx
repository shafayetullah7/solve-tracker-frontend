import { useLocation, useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, onCleanup, Show } from "solid-js";
import { PublicDiscoverPage } from "../../components/discover/PublicDiscoverPage";
import { BlockList } from "../../components/learning/blocks/BlockViews";
import { PublicationCurriculum } from "../../components/learning/publication/PublicationCurriculum";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../components/ui/LoadingPlaceholder";
import { loginPathWithReturn } from "../../lib/auth/forms";
import { learningSavedGuidesPath } from "../../lib/learning/paths";
import { createSavedStudyProgress } from "../../lib/learning/saved-study-progress";
import { ApiError } from "../../lib/api/errors";
import {
  publishedStudyGuideImageUrl, publishedStudyGuidesApi, type PublicationLesson, type PublishedStudyGuide,
} from "../../lib/api/modules/study-guide-publications.api";
import { publicStudyGuidePath, publicStudyGuidesPath } from "../../lib/discover/paths";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
type Failure = "missing" | "error";
type Result<T> = { key: string; value: T; failure?: never } | { key: string; value?: never; failure: Failure };

function failureFor(error: unknown): Failure {
  return error instanceof ApiError && (error.status === 400 || error.status === 404) ? "missing" : "error";
}

export default function PublicStudyGuidePage() {
  const params = useParams<{ id: string }>();
  const location = useLocation();
  const guideId = () => params.id?.toLowerCase() ?? "";
  const selected = createMemo(() => new URLSearchParams(location.search).get("lesson")?.toLowerCase() ?? null);
  const catalogHref = () => {
    const search = new URLSearchParams(location.search);
    search.delete("lesson");
    return `${publicStudyGuidesPath()}${search.size ? `?${search}` : ""}`;
  };
  const guideHref = () => publicStudyGuidePath(guideId(), undefined, location.search);
  const lessonHref = (id: string) => publicStudyGuidePath(guideId(), id, location.search);

  const [guideResult, setGuideResult] = createSignal<Result<PublishedStudyGuide>>();
  const [lessonResult, setLessonResult] = createSignal<Result<PublicationLesson>>();
  const [guideRetry, setGuideRetry] = createSignal(0);
  const [lessonRetry, setLessonRetry] = createSignal(0);

  const currentGuide = () => guideResult()?.key === guideId() ? guideResult() : undefined;
  const guide = () => currentGuide()?.value;
  const lessonIndex = createMemo(() => guide()?.curriculum.findIndex(({ id }) => id === selected()) ?? -1);
  const lessonKey = () => `${guideId()}/${selected()}`;
  const currentLesson = () => lessonResult()?.key === lessonKey() ? lessonResult() : undefined;

  const study = createSavedStudyProgress(() => guide()?.id, () => currentLesson()?.value?.id);

  createEffect(() => [guideId(), guideRetry()] as const, ([id]) => {
    setGuideResult(undefined);
    if (!UUID.test(id)) {
      setGuideResult({ key: id, failure: "missing" });
      return;
    }
    const request = new AbortController();
    onCleanup(() => request.abort());
    void publishedStudyGuidesApi.detail(id, request.signal).then(
      (value) => { if (!request.signal.aborted) setGuideResult({ key: id, value }); },
      (error) => { if (!request.signal.aborted) setGuideResult({ key: id, failure: failureFor(error) }); },
    );
  });

  createEffect(() => [guide(), selected(), lessonIndex(), lessonRetry()] as const, ([studyGuide, lessonId, index]) => {
    setLessonResult(undefined);
    if (!studyGuide || lessonId === null) return;
    const key = `${studyGuide.id}/${lessonId}`;
    if (index < 0) {
      setLessonResult({ key, failure: "missing" });
      return;
    }
    const request = new AbortController();
    onCleanup(() => request.abort());
    void publishedStudyGuidesApi.lesson(studyGuide.id, lessonId, request.signal).then(
      (value) => { if (!request.signal.aborted) setLessonResult({ key, value }); },
      (error) => { if (!request.signal.aborted) setLessonResult({ key, failure: failureFor(error) }); },
    );
  });

  return (
    <PublicDiscoverPage title={currentLesson()?.value?.title ?? guide()?.title ?? "Study guide"}>
      <a class="text-sm font-medium text-brand underline-offset-4 hover:underline" href={catalogHref()}>Back to Learning</a>
      <Show when={!currentGuide()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={currentGuide()?.failure}>{(failure) => (
        <section class="mt-6 space-y-3">
          <Show when={failure() === "missing"} fallback={
            <>
              <FormAlert>We couldn’t load this study guide.</FormAlert>
              <Button variant="secondary" onClick={() => setGuideRetry((number) => number + 1)}>Try again</Button>
            </>
          }>
            <h1 class="text-page font-semibold">This study guide is unavailable</h1>
            <p class="text-muted">It may have been unpublished or the link may be out of date.</p>
          </Show>
        </section>
      )}</Show>
      <Show when={guide()} keyed>{(studyGuide) => (
        <>
          <header class="my-6 space-y-2 border-b border-line pb-6 wrap-anywhere">
            <h1 class="text-page font-semibold tracking-tight">
              <Show when={selected() !== null} fallback={studyGuide.title}>
                <a href={guideHref()} class="hover:underline">{studyGuide.title}</a>
              </Show>
            </h1>
            <p class="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted">
              <a class="text-brand hover:underline" href={publicStudyGuidesPath({ author: studyGuide.author.handle })}>
                {studyGuide.author.name ? `${studyGuide.author.name} (@${studyGuide.author.handle})` : `@${studyGuide.author.handle}`}
              </a>
              <a class="capitalize hover:underline" href={publicStudyGuidesPath({ topic: studyGuide.topic })}>{studyGuide.topic}</a>
            </p>
            <div class="flex flex-wrap items-center gap-3 pt-2">
              <Show when={study.authStatus() === "anonymous"}>
                <a class="ui-button" data-variant="secondary"
                  href={loginPathWithReturn(publicStudyGuidePath(studyGuide.id, selected() ?? undefined), "/login")}>Sign in to save guide</a>
              </Show>
              <Show when={study.failure()}>
                <Button variant="secondary" onClick={study.retry}>Retry loading study progress</Button>
              </Show>
              <Show when={study.progress()}>{(progress) => (
                <Show when={progress().saved} fallback={<Button disabled={study.busy()} onClick={study.save}>Save guide</Button>}>
                  <span class="text-sm text-muted">Saved · {progress().completedLessonIds.length} of {studyGuide.curriculum.length} steps complete</span>
                  <Show when={selected() === null ? progress().resumeLessonId : undefined}>{(resume) => (
                    <a class="ui-button" data-variant="primary" href={lessonHref(resume())}>Resume studying</a>
                  )}</Show>
                  <a class="text-sm text-brand underline" href={learningSavedGuidesPath()}>Saved public guides</a>
                </Show>
              )}</Show>
              <Show when={study.notice()}>{(notice) => <span role="status" class="text-sm text-muted">{notice()}</span>}</Show>
            </div>
            <Show when={study.error()}>{(error) => <FormAlert variant="error">{error()}</FormAlert>}</Show>
          </header>
          <div class="grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(14rem,1fr)_minmax(0,2fr)]">
            <article aria-label="Guide reading area" class="min-w-0 space-y-5 rounded-panel border border-line bg-surface p-4 sm:p-6 lg:col-start-2 lg:row-start-1">
              <Show when={selected() !== null} fallback={
                <div class="space-y-4">
                  <h2 class="text-section font-semibold">About this guide</h2>
                  <Show when={studyGuide.description}><p class="whitespace-pre-wrap wrap-anywhere text-muted">{studyGuide.description}</p></Show>
                  <Show when={studyGuide.curriculum[0]}>{(first) => (
                    <a class="ui-button" data-variant="primary" href={lessonHref(first().id)}>Start reading</a>
                  )}</Show>
                </div>
              }>
                <a href="#guide-curriculum" class="text-sm text-brand underline lg:hidden">Jump to curriculum</a>
                <Show when={!currentLesson()}><LoadingPlaceholder variant="block" /></Show>
                <Show when={currentLesson()?.failure}>{(failure) => (
                  <Show when={failure() === "missing"} fallback={
                    <div class="space-y-3">
                      <FormAlert>We couldn’t load this lesson.</FormAlert>
                      <Button variant="secondary" onClick={() => setLessonRetry((number) => number + 1)}>Try again</Button>
                    </div>
                  }>
                    <h2 class="text-section font-semibold">This lesson is unavailable</h2>
                    <a class="text-brand underline" href={guideHref()}>Return to guide overview</a>
                  </Show>
                )}</Show>
                <Show when={currentLesson()?.value} keyed>{(lesson) => (
                  <>
                    <div class="space-y-1">
                      <p class="text-sm text-muted">Step {lessonIndex() + 1} of {studyGuide.curriculum.length}</p>
                      <h2 class="text-section font-semibold wrap-anywhere">{lesson.title}</h2>
                    </div>
                    <BlockList blocks={lesson.blocks} publishedImageUrl={(blockId) => publishedStudyGuideImageUrl(studyGuide.id, blockId)} />
                    <Show when={study.progress()?.saved}>
                      <Button variant="secondary" disabled={study.busy()}
                        onClick={() => study.complete(!study.progress()?.completedLessonIds.includes(lesson.id))}>
                        {study.progress()?.completedLessonIds.includes(lesson.id) ? "Mark incomplete" : "Mark complete"}
                      </Button>
                    </Show>
                    <nav class="flex flex-wrap gap-3 border-t border-line pt-4" aria-label="Adjacent steps">
                      <Show when={studyGuide.curriculum[lessonIndex() - 1]}>{(previous) => (
                        <a class="ui-button" data-variant="secondary" href={lessonHref(previous().id)}>Previous step</a>
                      )}</Show>
                      <Show when={studyGuide.curriculum[lessonIndex() + 1]}>{(next) => (
                        <a class="ui-button" data-variant="primary" href={lessonHref(next().id)}>Next step</a>
                      )}</Show>
                    </nav>
                  </>
                )}</Show>
              </Show>
            </article>
            <div id="guide-curriculum" class="min-w-0 scroll-mt-20 lg:col-start-1 lg:row-start-1">
              <PublicationCurriculum curriculum={studyGuide.curriculum} selected={selected() ?? undefined}
                completed={study.progress()?.completedLessonIds} lessonHref={lessonHref} />
            </div>
          </div>
        </>
      )}</Show>
    </PublicDiscoverPage>
  );
}
