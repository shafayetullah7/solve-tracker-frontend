import { Title } from "@solidjs/meta";
import { useNavigate, useParams } from "@solidjs/router";
import { createEffect, createMemo, createSignal, onSettled, Show } from "solid-js";
import { BlockList } from "../../../components/learning/blocks/BlockViews";
import { usePublicGuide } from "../../../components/learning/public/public-guide-context";
import { Button } from "../../../components/ui/Button";
import { FormAlert } from "../../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../../components/ui/LoadingPlaceholder";
import { publicLearningApi, publicLessonImageUrl, type PublicLesson } from "../../../lib/api/modules/public-learning.api";
import { learningEditPath, publicGuidePath, publicLessonPath } from "../../../lib/learning/paths";
import { lessonNeighbors } from "../../../lib/learning/public-curriculum";
import { publicLoadFailure, type PublicLoadResult } from "../../../lib/learning/public-request";

function isTypingTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement
    && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/** One lesson of a published guide, with previous/next navigation. */
export default function PublicLessonPage() {
  const params = useParams<{ lessonId: string }>();
  const navigate = useNavigate();
  const { guide, isAuthor, setSelected } = usePublicGuide();
  const lessonId = () => params.lessonId?.toLowerCase() ?? "";
  const position = createMemo(() => lessonNeighbors(guide().curriculum, lessonId()));
  const [result, setResult] = createSignal<PublicLoadResult<PublicLesson>>();
  const [retry, setRetry] = createSignal(0);
  let heading: HTMLHeadingElement | undefined;

  const key = () => `${guide().id}/${lessonId()}`;
  const current = () => result()?.key === key() ? result() : undefined;
  const lesson = () => current()?.value;

  createEffect(() => lessonId(), (id) => { setSelected(id); });
  onSettled(() => () => setSelected(undefined));

  createEffect(() => [guide().id, lessonId(), position().index, retry()] as const, ([guideId, id, index]) => {
    const requestKey = `${guideId}/${id}`;
    setResult(undefined);
    // Not in the reader's curriculum: drafted, removed or never published.
    if (index < 0) {
      setResult({ key: requestKey, failure: "missing" });
      return;
    }
    const request = new AbortController();
    void publicLearningApi.lesson(guideId, id, request.signal).then(
      (value) => { if (!request.signal.aborted) setResult({ key: requestKey, value }); },
      (error) => { if (!request.signal.aborted) setResult({ key: requestKey, failure: publicLoadFailure(error) }); },
    );
    return () => request.abort();
  });

  // A new lesson starts at its title for keyboard and screen reader users.
  createEffect(() => lesson()?.id, (id) => {
    if (!id || !heading) return;
    window.scrollTo({ top: 0 });
    heading.focus({ preventScroll: true });
  });

  onSettled(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (isTypingTarget(event.target) || document.querySelector("dialog[open]")) return;
      const target = event.key === "ArrowLeft" ? position().previous : event.key === "ArrowRight" ? position().next : undefined;
      if (!target) return;
      event.preventDefault();
      navigate(publicLessonPath(guide().id, target.id));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  return (
    <article aria-labelledby="public-lesson-title" class="min-w-0 rounded-panel border border-line bg-surface p-5 sm:p-8">
      <Show when={lesson()?.title}>{(title) => <Title>{title()} · {guide().title} — Practice</Title>}</Show>

      <Show when={!current()}><LoadingPlaceholder variant="block" lines={3} /></Show>

      <Show when={current()?.failure}>{(failure) => (
        <div class="space-y-3">
          <Show when={failure() === "missing"} fallback={
            <>
              <h2 id="public-lesson-title" class="text-section font-semibold">We couldn’t load this lesson</h2>
              <FormAlert>Check your connection and try again.</FormAlert>
              <Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button>
            </>
          }>
            <h2 id="public-lesson-title" class="text-section font-semibold">This lesson isn’t available</h2>
            <p class="text-muted">The author may have moved, hidden or removed it.</p>
            <a class="ui-button" data-variant="secondary" href={publicGuidePath(guide().id)}>Back to the guide</a>
          </Show>
        </div>
      )}</Show>

      <Show when={lesson()}>{(loaded) => (
        <div class="space-y-6">
          <header class="space-y-2">
            <p class="text-label text-muted tabular-nums">Lesson {position().index + 1} of {position().total}</p>
            <h2 id="public-lesson-title" ref={heading} tabindex="-1"
              class="text-page font-semibold tracking-tight wrap-anywhere focus:outline-none">{loaded().title}</h2>
            <Show when={isAuthor()}>
              <a class="inline-flex min-h-11 items-center text-label font-medium text-brand underline-offset-4 hover:underline"
                href={learningEditPath(guide().id, loaded().id)}>Edit this lesson</a>
            </Show>
          </header>
          <BlockList blocks={loaded().blocks} publishedImageUrl={(blockId) => publicLessonImageUrl(guide().id, blockId)} />
          <nav aria-label="Lesson navigation" class="grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
            <Show when={position().previous}>{(previous) => (
              <a class="flex min-h-11 flex-col rounded-control border border-line px-4 py-3 hover:bg-surface-muted sm:col-start-1"
                href={publicLessonPath(guide().id, previous().id)} rel="prev">
                <span class="text-caption text-muted">Previous</span>
                <span class="font-medium wrap-anywhere">{previous().title}</span>
              </a>
            )}</Show>
            <Show when={position().next}>{(next) => (
              <a class="flex min-h-11 flex-col rounded-control border border-brand bg-brand-soft px-4 py-3 text-right hover:bg-surface-muted sm:col-start-2"
                href={publicLessonPath(guide().id, next().id)} rel="next">
                <span class="text-caption text-muted">Next</span>
                <span class="font-medium wrap-anywhere">{next().title}</span>
              </a>
            )}</Show>
          </nav>
          <p class="hidden text-caption text-muted lg:block">Tip: use the ← and → keys to move between lessons.</p>
        </div>
      )}</Show>
    </article>
  );
}
