import { Meta } from "@solidjs/meta";
import { useLocation, useNavigate } from "@solidjs/router";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { PublicCatalogHeader } from "../../components/discover/PublicCatalogHeader";
import { PublicDiscoverPage } from "../../components/discover/PublicDiscoverPage";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../components/ui/LoadingPlaceholder";
import { publicLearningApi, type PublicGuideCard } from "../../lib/api/modules/public-learning.api";
import { publicGuidePath, publicLearningPath } from "../../lib/learning/paths";
import { formatPublicDate } from "../../lib/learning/public-request";

type CatalogState = { search: string; items: PublicGuideCard[]; next: string | null; failed?: boolean };

/**
 * Public catalog of published study guides.
 * Route policy: anyone may browse; noindex; client-fetched; never cached.
 */
export default function PublicLearningCatalog() {
  const location = useLocation();
  const navigate = useNavigate();
  const filters = () => {
    const params = new URLSearchParams(location.search);
    return { q: params.get("q") ?? undefined, author: params.get("author") ?? undefined };
  };
  const [state, setState] = createSignal<CatalogState>();
  const [attempt, setAttempt] = createSignal(0);
  const [loadingMore, setLoadingMore] = createSignal(false);
  const [moreFailed, setMoreFailed] = createSignal(false);
  let moreRequest: AbortController | undefined;
  const current = () => state()?.search === location.search ? state() : undefined;

  createEffect(() => [location.search, attempt()] as const, ([search]) => {
    setState(undefined);
    setMoreFailed(false);
    moreRequest?.abort();
    const request = new AbortController();
    void publicLearningApi.catalog(filters(), request.signal).then(
      (page) => { if (!request.signal.aborted) setState({ search, ...page }); },
      () => { if (!request.signal.aborted) setState({ search, items: [], next: null, failed: true }); },
    );
    return () => request.abort();
  });

  function loadMore() {
    const loaded = current();
    if (!loaded?.next || loadingMore()) return;
    moreRequest = new AbortController();
    const request = moreRequest;
    setLoadingMore(true);
    setMoreFailed(false);
    void publicLearningApi.catalog({ ...filters(), after: loaded.next }, request.signal).then(
      (page) => {
        if (request.signal.aborted) return;
        setState((previous) => previous && { ...previous, items: [...previous.items, ...page.items], next: page.next });
      },
      () => { if (!request.signal.aborted) setMoreFailed(true); },
    ).finally(() => { if (!request.signal.aborted) setLoadingMore(false); });
  }
  onCleanup(() => moreRequest?.abort());

  return (
    <PublicDiscoverPage title="Learning">
      <Meta name="robots" content="noindex" />
      <Meta name="description" content="Read study guides shared by the Practice community — no account needed." />
      <PublicCatalogHeader title="Learning"
        description="Study guides shared by the Practice community. Read any lesson for free — no account needed." />

      <div class="my-6 flex flex-wrap items-end gap-3">
        <form role="search" class="flex min-w-0 flex-1 flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          const q = new FormData(event.currentTarget).get("q");
          navigate(publicLearningPath({ q: typeof q === "string" ? q : undefined, author: filters().author }));
        }}>
          <label class="min-w-0 flex-1 space-y-1 text-label font-medium sm:max-w-md">
            <span class="block">Search guides</span>
            <input class="ui-field w-full" name="q" type="search" maxlength={100}
              value={filters().q ?? ""} placeholder="Title or description" />
          </label>
          <Button type="submit" variant="secondary">Search</Button>
        </form>
        <Show when={filters().q}>
          <a class="ui-button" data-variant="ghost" href={publicLearningPath({ author: filters().author })}>Clear search</a>
        </Show>
        <Show when={filters().author}>{(author) => (
          <a class="ui-button" data-variant="ghost" href={publicLearningPath({ q: filters().q })}
            aria-label={`Remove author filter ${author()}`}>
            Author: @{author()} ✕
          </a>
        )}</Show>
      </div>

      <Show when={!current()}><LoadingPlaceholder variant="row" lines={3} /></Show>
      <Show when={current()?.failed}>
        <div class="space-y-3">
          <FormAlert>We couldn’t load the guides. Check your connection and try again.</FormAlert>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      </Show>
      <Show when={current() && !current()!.failed ? current() : undefined}>{(catalog) => (
        <Show when={catalog().items.length > 0} fallback={
          <div class="space-y-2 rounded-panel border border-line bg-surface p-5">
            <Show when={filters().q || filters().author} fallback={
              <>
                <p class="font-medium">No guides have been published yet.</p>
                <p class="text-muted">Write a guide in your workspace and publish it to share it here.</p>
              </>
            }>
              <p class="font-medium">No guides match your search.</p>
              <a class="inline-block text-label font-medium text-brand underline underline-offset-4" href={publicLearningPath()}>Show all guides</a>
            </Show>
          </div>
        }>
          <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Study guides">
            <For each={catalog().items}>{(item) => (
              <li class="relative flex h-full min-w-0 flex-col gap-3 rounded-panel border border-line bg-surface p-5 wrap-anywhere focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand hover:border-brand">
                <h2 class="text-section font-semibold text-ink">
                  <a class="after:absolute after:inset-0 after:content-[''] focus:outline-none" href={publicGuidePath(item.id)}>{item.title}</a>
                </h2>
                <Show when={item.description}><p class="line-clamp-3 text-muted">{item.description}</p></Show>
                <div class="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-muted">
                  <a class="relative z-10 text-brand underline-offset-4 hover:underline" href={publicLearningPath({ author: item.author.handle })}>
                    {item.author.name}
                  </a>
                  <span>{item.lessonCount} {item.lessonCount === 1 ? "lesson" : "lessons"}</span>
                  <span>Updated {formatPublicDate(item.updatedAt)}</span>
                </div>
              </li>
            )}</For>
          </ul>
          <div class="mt-6 flex flex-wrap items-center gap-3">
            <Show when={catalog().next}>
              <Button variant="secondary" disabled={loadingMore()} aria-busy={loadingMore()} onClick={loadMore}>
                {loadingMore() ? "Loading…" : "Load more guides"}
              </Button>
            </Show>
            <Show when={moreFailed()}><span role="alert" class="text-label text-danger">Couldn’t load more guides. Try again.</span></Show>
          </div>
        </Show>
      )}</Show>
    </PublicDiscoverPage>
  );
}
