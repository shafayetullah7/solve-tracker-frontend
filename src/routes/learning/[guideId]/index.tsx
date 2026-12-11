import { For, onSettled, Show } from "solid-js";
import { usePublicGuide } from "../../../components/learning/public/public-guide-context";
import { publicLessonPath } from "../../../lib/learning/paths";
import { firstLessonWithin, readableLessons } from "../../../lib/learning/public-curriculum";
import { formatPublicDate } from "../../../lib/learning/public-request";

/** Guide overview: what the guide covers and where to start reading. */
export default function PublicGuideOverview() {
  const { guide, setSelected } = usePublicGuide();
  onSettled(() => { setSelected(undefined); });
  const lessons = () => readableLessons(guide().curriculum);
  const topLevel = () => guide().curriculum.filter((node) => node.parentId === null);

  return (
    <article class="min-w-0 space-y-6 rounded-panel border border-line bg-surface p-5 sm:p-8">
      <section class="space-y-3">
        <h2 class="text-section font-semibold">About this guide</h2>
        <Show when={guide().description} fallback={<p class="text-muted">The author hasn’t added a description.</p>}>
          <p class="max-w-prose whitespace-pre-wrap wrap-anywhere leading-7 text-ink">{guide().description}</p>
        </Show>
        <p class="text-label text-muted">Published {formatPublicDate(guide().publishedAt)}</p>
      </section>
      <Show when={lessons()[0]}>{(first) => (
        <a class="ui-button" data-variant="primary" href={publicLessonPath(guide().id, first().id)}>Start reading</a>
      )}</Show>
      <section class="space-y-3 border-t border-line pt-6">
        <h2 class="text-section font-semibold">What you’ll cover</h2>
        <ol class="list-decimal space-y-2 pl-5 marker:text-muted">
          <For each={topLevel()}>{(node) => (
            <li class="wrap-anywhere">
              <Show when={firstLessonWithin(guide().curriculum, node.id)} fallback={node.title}>{(lesson) => (
                <a class="text-brand underline-offset-4 hover:underline" href={publicLessonPath(guide().id, lesson().id)}>
                  {node.title}
                </a>
              )}</Show>
            </li>
          )}</For>
        </ol>
      </section>
    </article>
  );
}
