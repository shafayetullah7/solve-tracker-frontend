import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { PublicDiscoverPage } from "../../components/discover/PublicDiscoverPage";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../components/ui/LoadingPlaceholder";
import { starterCatalogApi } from "../../lib/api/modules/starter-catalog.api";
import { useAuth } from "../../lib/auth/context";
import { publicStarterListPath } from "../../lib/discover/paths";

export default function PublicDiscover() {
  const auth = useAuth();
  const [attempt, setAttempt] = createSignal(0);
  const [result, setResult] = createSignal<Awaited<ReturnType<typeof starterCatalogApi.catalog>>>();
  const [failed, setFailed] = createSignal(false);

  createEffect(attempt, () => {
    const controller = new AbortController();
    onCleanup(() => controller.abort());
    setFailed(false);
    void starterCatalogApi.catalog(controller.signal).then(
      (catalog) => { if (!controller.signal.aborted) setResult(catalog); },
      () => { if (!controller.signal.aborted) setFailed(true); },
    );
  });

  return (
    <PublicDiscoverPage title="Discover">
      <header class="flex flex-wrap items-end justify-between gap-5 border-b border-line pb-6">
        <div class="space-y-2">
          <h1 class="text-page font-semibold tracking-tight">Discover</h1>
          <p class="max-w-xl text-muted">Explore coding problem lists curated by Practice. Open any problem or copy a list to track it in your workspace.</p>
        </div>
        <Show when={auth.status() === "authenticated"}>
          <a class="ui-button" data-variant="secondary" href="/app/discover">Go to For you</a>
        </Show>
      </header>
      <section class="mt-8 space-y-4" aria-labelledby="starter-lists-title">
        <h2 id="starter-lists-title" class="text-section font-semibold">Starter lists</h2>
        <Show when={failed()}>
          <FormAlert>We couldn’t load the starter lists.</FormAlert>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </Show>
        <Show when={!result() && !failed()}><LoadingPlaceholder variant="block" /></Show>
        <Show when={result()}>
          {(catalog) => (
            <Show when={catalog().items.length} fallback={<p class="text-muted">There are no starter lists available yet.</p>}>
              <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <For each={catalog().items}>
                  {(list) => (
                    <li>
                      <a class="flex h-full flex-col gap-2 rounded-panel border border-line bg-surface p-5 hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand" href={publicStarterListPath(list.slug)}>
                        <h3 class="text-section font-semibold text-ink">{list.name}</h3>
                        <p class="text-muted">{list.description}</p>
                        <span class="mt-auto pt-2 text-sm font-medium text-brand">{list.total} problems</span>
                      </a>
                    </li>
                  )}
                </For>
              </ul>
            </Show>
          )}
        </Show>
      </section>
    </PublicDiscoverPage>
  );
}
