import { useLocation, useNavigate } from "@solidjs/router";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { PublicDiscoverPage } from "../../components/discover/PublicDiscoverPage";
import { PlatformMark } from "../../components/platforms/PlatformMark";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../components/ui/LoadingPlaceholder";
import { publicPracticeListsApi } from "../../lib/api/modules/practice-lists.api";
import { publicPracticeListPath, publicPracticeListsPath } from "../../lib/discover/paths";

type Catalog = Awaited<ReturnType<typeof publicPracticeListsApi.catalog>>;

export default function PublicPracticeLists() {
  const location = useLocation();
  const navigate = useNavigate();
  const params = () => new URLSearchParams(location.search);
  const filters = () => ({
    author: params().get("author") ?? undefined,
    topic: params().get("topic") ?? undefined,
  });
  const [attempt, setAttempt] = createSignal(0);
  const [state, setState] = createSignal<{ search: string; catalog?: Catalog; failed?: boolean }>();
  const current = () => {
    const loaded = state();
    return loaded?.search === location.search ? loaded : undefined;
  };

  createEffect(
    () => [location.search, attempt()] as const,
    ([search]) => {
      setState(undefined);
      const query = new URLSearchParams(search);
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void publicPracticeListsApi.catalog({
        author: query.get("author") ?? undefined,
        topic: query.get("topic") ?? undefined,
        after: query.get("after") ?? undefined,
      }, controller.signal).then(
        (catalog) => { if (!controller.signal.aborted) setState({ search, catalog }); },
        () => { if (!controller.signal.aborted) setState({ search, failed: true }); },
      );
    },
  );


  return (
    <PublicDiscoverPage title="Practice Lists">
      <header class="flex flex-wrap items-end justify-between gap-5 border-b border-line pb-6">
        <div class="space-y-2">
          <h1 class="text-page font-semibold tracking-tight">Practice Lists</h1>
          <p class="max-w-xl text-muted">Explore problem lists shared by the Practice community.</p>
        </div>
        <a class="ui-button" data-variant="secondary" href="/starter-lists">Starter Lists by Practice</a>
      </header>

      <div class="my-6 flex flex-wrap items-end gap-4">
        <form class="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          const topic = new FormData(event.currentTarget).get("topic");
          navigate(publicPracticeListsPath({ ...filters(), topic: typeof topic === "string" ? topic.trim() : undefined }));
        }}>
          <label class="space-y-1 text-sm font-medium">
            <span class="block">Topic</span>
            <input class="ui-field" name="topic" type="search" maxlength={100}
              list="practice-list-topics" value={filters().topic ?? ""} placeholder="All topics" />
          </label>
          <datalist id="practice-list-topics">
            <For each={current()?.catalog?.topics}>{(topic) => <option value={topic} />}</For>
          </datalist>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>
        <Show when={filters().topic}>
          <a class="ui-button" data-variant="secondary" href={publicPracticeListsPath({ author: filters().author })}>
            Clear topic filter
          </a>
        </Show>
        <Show when={filters().author}>
          <a class="ui-button" data-variant="secondary" href={publicPracticeListsPath({ topic: filters().topic })}>
            Clear author filter (@{filters().author})
          </a>
        </Show>
      </div>

      <Show when={!current()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={current()?.failed}>
        <div class="space-y-3">
          <FormAlert>We couldn’t load the practice lists.</FormAlert>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      </Show>
      <Show when={current()?.catalog}>
        {(catalog) => (
          <>
            <Show when={catalog().items.length} fallback={
              <div class="space-y-2 rounded-panel border border-line bg-surface p-5">
                <p class="font-medium">No practice lists found.</p>
                <p class="text-muted">Try another topic or browse the starter lists curated by Practice.</p>
              </div>
            }>
              <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Published practice lists">
                <For each={catalog().items}>
                  {(item) => (
                    <li class="flex h-full flex-col gap-3 rounded-panel border border-line bg-surface p-5">
                      <div>
                        <h2 class="text-section font-semibold text-ink">
                          <a class="hover:underline" href={`${publicPracticeListPath(item.id)}${location.search}`}>{item.title}</a>
                        </h2>
                        <a class="mt-1 inline-block text-sm text-brand underline-offset-4 hover:underline"
                          href={publicPracticeListsPath({ topic: filters().topic, author: item.author.handle })}>
                          {item.author.name} (@{item.author.handle})
                        </a>
                      </div>
                      <Show when={item.description}><p class="text-muted">{item.description}</p></Show>
                      <div class="mt-auto flex flex-wrap items-center gap-3 text-sm text-muted">
                        <a class="capitalize text-brand hover:underline" href={publicPracticeListsPath({ ...filters(), topic: item.topicKey })}>{item.topicKey}</a>
                        <span>{item.problemCount} {item.problemCount === 1 ? "problem" : "problems"}</span>
                        <For each={item.platforms.slice(0, 3)}>{(slug) => <PlatformMark slug={slug} />}</For>
                      </div>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <nav class="mt-6 flex flex-wrap gap-3" aria-label="Practice list pages">
              <Show when={params().has("after")}>
                <a class="ui-button" data-variant="secondary" href={publicPracticeListsPath(filters())}>First page</a>
              </Show>
              <Show when={catalog().next}>{(after) => {
                const query = () => {
                  const next = params();
                  next.set("after", after());
                  return next;
                };
                return <a class="ui-button" data-variant="secondary" href={`/practice-lists?${query()}`}>Next page</a>;
              }}</Show>
            </nav>
          </>
        )}
      </Show>
    </PublicDiscoverPage>
  );
}
