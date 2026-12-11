import { useLocation, useNavigate } from "@solidjs/router";
import { createEffect, createSignal, createUniqueId, For, onCleanup, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { PublicCatalogHeader } from "./PublicCatalogHeader";
import { PublicDiscoverPage } from "./PublicDiscoverPage";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/FormAlert";
import { LoadingPlaceholder } from "../ui/LoadingPlaceholder";
type CatalogItem = { id: string; title: string; topicKey: string; author: { name: string | null; handle: string } };
type Filters = { author?: string; topic?: string };
type Catalog<Item> = { items: Item[]; topics: string[]; next: string | null };

export function PublicPublicationCatalog<Item extends CatalogItem>(props: {
  title: string;
  description: string;
  emptyTitle: string;
  emptyHint: string;
  starterLists?: boolean;
  action?: JSX.Element;
  path: (filters?: Filters) => string;
  detailPath: (id: string) => string;
  load: (filters: Filters & { after?: string }, signal: AbortSignal) => Promise<Catalog<Item>>;
  summary: (item: Item) => JSX.Element;
  metadata?: (item: Item) => JSX.Element;
}) {
  const topicsId = createUniqueId();
  const location = useLocation();
  const navigate = useNavigate();
  const params = () => new URLSearchParams(location.search);
  const filters = () => ({
    author: params().get("author") ?? undefined,
    topic: params().get("topic") ?? undefined,
  });
  const [attempt, setAttempt] = createSignal(0);
  const [state, setState] = createSignal<{ search: string; catalog?: Catalog<Item>; failed?: boolean }>();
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
      void props.load({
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
    <PublicDiscoverPage title={props.title}>
      <PublicCatalogHeader title={props.title} description={props.description} action={props.action ?? (
        <Show when={props.starterLists && current()?.catalog?.items.length}>
          <a class="ui-button" data-variant="secondary" href="/starter-lists">Starter Lists by Practice</a>
        </Show>
      )} />

      <div class="my-6 flex flex-wrap items-end gap-4">
        <form class="flex flex-wrap items-end gap-2" onSubmit={(event) => {
          event.preventDefault();
          const topic = new FormData(event.currentTarget).get("topic");
          navigate(props.path({ ...filters(), topic: typeof topic === "string" ? topic.trim() : undefined }));
        }}>
          <label class="space-y-1 text-sm font-medium">
            <span class="block">Topic</span>
            <input class="ui-field" name="topic" type="search" maxlength={100}
              list={topicsId} value={filters().topic ?? ""} placeholder="All topics" />
          </label>
          <datalist id={topicsId}>
            <For each={current()?.catalog?.topics}>{(topic) => <option value={topic} />}</For>
          </datalist>
          <Button type="submit" variant="secondary">Filter</Button>
        </form>
        <Show when={filters().topic}>
          <a class="ui-button" data-variant="secondary" href={props.path({ author: filters().author })}>
            Clear topic filter
          </a>
        </Show>
        <Show when={filters().author}>
          <a class="ui-button" data-variant="secondary" href={props.path({ topic: filters().topic })}>
            Clear author filter (@{filters().author})
          </a>
        </Show>
      </div>

      <Show when={!current()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={current()?.failed}>
        <div class="space-y-3">
          <FormAlert>We couldn’t load this catalog.</FormAlert>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      </Show>
      <Show when={current()?.catalog}>
        {(catalog) => (
          <>
            <Show when={catalog().items.length} fallback={
              <div class="space-y-2 rounded-panel border border-line bg-surface p-5">
                <Show when={filters().topic || filters().author} fallback={
                  <>
                    <p class="font-medium">{props.emptyTitle}</p>
                    <p class="text-muted">{props.emptyHint}</p>
                  </>
                }>
                  <p class="font-medium">No results match these filters.</p>
                  <a class="inline-block text-sm font-medium text-brand underline underline-offset-4" href={props.path()}>
                    Clear all filters
                  </a>
                </Show>
                <Show when={props.starterLists}>
                  <a class="ui-button mt-2" data-variant="secondary" href="/starter-lists">Browse Starter Lists</a>
                </Show>
              </div>
            }>
              <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label={props.title}>
                <For each={catalog().items}>
                  {(item) => (
                    <li class="flex h-full min-w-0 flex-col gap-3 rounded-panel border border-line bg-surface p-5 wrap-anywhere">
                      <div>
                        <h2 class="text-section font-semibold text-ink">
                          <a class="hover:underline" href={`${props.detailPath(item.id)}${location.search}`}>{item.title}</a>
                        </h2>
                        <a class="mt-1 inline-block max-w-full text-sm text-brand underline-offset-4 hover:underline"
                          href={props.path({ topic: filters().topic, author: item.author.handle })}>
                          {item.author.name ? `${item.author.name} (@${item.author.handle})` : `@${item.author.handle}`}
                        </a>
                      </div>
                      {props.summary(item)}
                      <div class="mt-auto flex flex-wrap items-center gap-3 text-sm text-muted">
                        <a class="min-w-0 capitalize text-brand hover:underline" href={props.path({ ...filters(), topic: item.topicKey })}>{item.topicKey}</a>
                        {props.metadata?.(item)}
                      </div>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
            <nav class="mt-6 flex flex-wrap gap-3" aria-label={`${props.title} pages`}>
              <Show when={params().has("after")}>
                <a class="ui-button" data-variant="secondary" href={props.path(filters())}>First page</a>
              </Show>
              <Show when={catalog().next}>{(after) => {
                const query = () => {
                  const next = params();
                  next.set("after", after());
                  return next;
                };
                return <a class="ui-button" data-variant="secondary" href={`${props.path()}?${query()}`}>Next page</a>;
              }}</Show>
            </nav>
          </>
        )}
      </Show>
    </PublicDiscoverPage>
  );
}
