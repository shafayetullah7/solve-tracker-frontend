import { Meta, Title } from "@solidjs/meta";
import { useParams } from "@solidjs/router";
import { createEffect, createSignal, Show, type ParentProps } from "solid-js";
import { PublicGuideContext } from "../../components/learning/public/public-guide-context";
import { PublicCurriculum } from "../../components/learning/public/PublicCurriculum";
import { PublicFrame } from "../../components/public/PublicFrame";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../components/ui/LoadingPlaceholder";
import { IconClose, IconMenu } from "../../icons";
import { publicLearningApi, type PublicGuide } from "../../lib/api/modules/public-learning.api";
import { useAuth } from "../../lib/auth/context";
import { learningGuidePath, publicGuidePath, publicLearningPath, publicLessonPath } from "../../lib/learning/paths";
import { readableLessons } from "../../lib/learning/public-curriculum";
import { formatPublicDate, publicLoadFailure, type PublicLoadResult } from "../../lib/learning/public-request";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Public guide shell: loads the guide and its curriculum once, then lets the
 * overview and lesson pages render inside it without reloading either.
 * Route policy: anyone may read; noindex; client-fetched; never cached.
 */
export default function PublicGuideLayout(props: ParentProps) {
  const params = useParams<{ guideId: string }>();
  const auth = useAuth();
  const guideId = () => params.guideId?.toLowerCase() ?? "";
  const [result, setResult] = createSignal<PublicLoadResult<PublicGuide>>();
  const [retry, setRetry] = createSignal(0);
  const [selected, setSelected] = createSignal<string>();
  let drawer: HTMLDialogElement | undefined;

  const current = () => result()?.key === guideId() ? result() : undefined;
  const guide = () => current()?.value;
  const isAuthor = () => {
    const handle = auth.user()?.handle;
    return Boolean(handle && guide() && handle.toLowerCase() === guide()!.author.handle.toLowerCase());
  };

  createEffect(() => [guideId(), retry()] as const, ([id]) => {
    setResult(undefined);
    if (!UUID.test(id)) {
      setResult({ key: id, failure: "missing" });
      return;
    }
    const request = new AbortController();
    void publicLearningApi.guide(id, request.signal).then(
      (value) => { if (!request.signal.aborted) setResult({ key: id, value }); },
      (error) => { if (!request.signal.aborted) setResult({ key: id, failure: publicLoadFailure(error) }); },
    );
    return () => request.abort();
  });

  const closeDrawer = () => drawer?.close();

  return (
    <main id="main-content" class="flex flex-1 flex-col bg-canvas">
      <Title>{guide()?.title ?? "Study guide"} — Practice</Title>
      <Meta name="robots" content="noindex" />
      <Show when={guide()?.description}>{(description) => <Meta name="description" content={description()} />}</Show>
      <PublicFrame class="py-6 sm:py-10">
        <a class="inline-flex min-h-11 items-center text-label font-medium text-brand underline-offset-4 hover:underline"
          href={publicLearningPath()}>All guides</a>

        <Show when={!current()}>
          <div class="mt-4 space-y-6"><LoadingPlaceholder variant="text" lines={2} /><LoadingPlaceholder variant="block" /></div>
        </Show>

        <Show when={current()?.failure}>{(failure) => (
          <section class="mt-6 max-w-2xl space-y-3">
            <Show when={failure() === "missing"} fallback={
              <>
                <h1 class="text-page font-semibold tracking-tight">We couldn’t load this guide</h1>
                <FormAlert>Check your connection and try again.</FormAlert>
                <Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button>
              </>
            }>
              <h1 class="text-page font-semibold tracking-tight">This guide isn’t available</h1>
              <p class="text-muted">Its author may have made it private, or the link may be out of date.</p>
              <a class="ui-button" data-variant="secondary" href={publicLearningPath()}>Browse guides</a>
            </Show>
          </section>
        )}</Show>

        <Show when={guide()}>{(loaded) => (
          <PublicGuideContext value={{ guide: () => loaded(), isAuthor, setSelected }}>
            <header class="mt-2 space-y-3 border-b border-line pb-6">
              <h1 class="text-page font-semibold tracking-tight wrap-anywhere">
                <a class="hover:underline" href={publicGuidePath(loaded().id)}>{loaded().title}</a>
              </h1>
              <p class="flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted">
                <span>
                  By{" "}
                  <Show when={loaded().author.profileVisible} fallback={<span class="font-medium text-ink">{loaded().author.name}</span>}>
                    <a class="font-medium text-brand underline-offset-4 hover:underline" href={`/u/${encodeURIComponent(loaded().author.handle)}`}>
                      {loaded().author.name}
                    </a>
                  </Show>
                </span>
                <span aria-hidden="true">·</span>
                <span>{loaded().lessonCount} {loaded().lessonCount === 1 ? "lesson" : "lessons"}</span>
                <span aria-hidden="true">·</span>
                <span>Updated {formatPublicDate(loaded().updatedAt)}</span>
              </p>
              <Show when={isAuthor()}>
                <div class="flex flex-wrap items-center gap-3 rounded-panel border border-line bg-brand-soft px-4 py-3 text-label">
                  <span class="min-w-0 flex-1">This is your public guide. Readers see your latest saved changes.</span>
                  <a class="ui-button" data-variant="secondary" href={learningGuidePath(loaded().id)}>Manage guide</a>
                </div>
              </Show>
            </header>

            <div class="mt-6 lg:hidden">
              <Button variant="secondary" onClick={() => drawer?.showModal()}>
                <IconMenu class="h-4 w-4" /> Contents · {readableLessons(loaded().curriculum).length} lessons
              </Button>
            </div>
            <dialog ref={drawer} aria-label="Guide contents"
              class="m-0 h-dvh max-h-dvh w-[min(22rem,90vw)] max-w-none overflow-y-auto border-r border-line bg-surface p-4 text-ink backdrop:bg-ink/40"
              onClick={(event) => { if (event.target === drawer) closeDrawer(); }}>
              <div class="mb-3 flex items-center justify-between gap-3">
                <p class="text-section font-semibold">Contents</p>
                <button type="button" class="ui-button" data-variant="ghost" aria-label="Close contents" onClick={closeDrawer}>
                  <IconClose class="h-5 w-5" />
                </button>
              </div>
              <PublicCurriculum curriculum={loaded().curriculum} selected={selected()}
                lessonHref={(id) => publicLessonPath(loaded().id, id)} onNavigate={closeDrawer} />
            </dialog>

            <div class="mt-6 grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(15rem,18rem)_minmax(0,1fr)]">
              <aside class="sticky top-4 hidden max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-panel border border-line bg-surface p-3 lg:block">
                <p class="px-3 pb-2 pt-1 text-caption font-semibold uppercase tracking-widest text-muted">Contents</p>
                <PublicCurriculum curriculum={loaded().curriculum} selected={selected()}
                  lessonHref={(id) => publicLessonPath(loaded().id, id)} />
              </aside>
              <div class="min-w-0">{props.children}</div>
            </div>
          </PublicGuideContext>
        )}</Show>
      </PublicFrame>
    </main>
  );
}
