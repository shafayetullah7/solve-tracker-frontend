import { useParams } from "@solidjs/router";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { PublicDiscoverPage } from "../../../components/discover/PublicDiscoverPage";
import { PeopleCopyTopicButton } from "../../../components/people/PeopleCopyTopicButton";
import { PlatformMark } from "../../../components/platforms/PlatformMark";
import { Button } from "../../../components/ui/Button";
import { FormAlert } from "../../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../../components/ui/LoadingPlaceholder";
import { ApiError } from "../../../lib/api/errors";
import { createStarterListActions, starterCatalogApi, type StarterList } from "../../../lib/api/modules/starter-catalog.api";
import { useAuth } from "../../../lib/auth/context";
import { loginPathWithReturn } from "../../../lib/auth/forms";
import { publicStarterListPath } from "../../../lib/discover/paths";
import { paths } from "../../../router";

type LoadState =
  | { slug: string; kind: "ready"; list: StarterList }
  | { slug: string; kind: "missing" | "error" };

export default function PublicStarterList() {
  const params = useParams();
  const auth = useAuth();
  const actions = createStarterListActions(auth.productClient);
  const slug = () => params.slug ?? "";
  const viewerId = () => auth.status() === "authenticated" ? auth.user()?.id : undefined;
  const [attempt, setAttempt] = createSignal(0);
  const [state, setState] = createSignal<LoadState>();
  const [libraryRefresh, setLibraryRefresh] = createSignal(0);
  const [library, setLibrary] = createSignal<{ list: StarterList; viewer: string; urls: Set<string> }>();
  const current = () => {
    const loaded = state();
    return loaded?.slug === slug() ? loaded : undefined;
  };
  const list = () => {
    const loaded = current();
    return loaded?.kind === "ready" ? loaded.list : undefined;
  };

  createEffect(
    () => [slug(), attempt()] as const,
    ([key]) => {
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      setState(undefined);
      if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(key) || key.length > 80) {
        setState({ slug: key, kind: "missing" });
        return;
      }
      void starterCatalogApi.detail(key, controller.signal).then(
        (detail) => {
          if (!controller.signal.aborted) setState({ slug: key, kind: "ready", list: detail });
        },
        (error) => {
          if (controller.signal.aborted) return;
          setState({ slug: key, kind: error instanceof ApiError && error.status === 404 ? "missing" : "error" });
        },
      );
    },
  );

  createEffect(
    () => [list(), viewerId(), libraryRefresh()] as const,
    ([currentList, viewer]) => {
      setLibrary(undefined);
      if (!currentList || !viewer) return;
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void actions.library(currentList.slug, controller.signal).then(
        ({ urls }) => {
          if (!controller.signal.aborted) setLibrary({ list: currentList, viewer, urls: new Set(urls) });
        },
        () => {},
      );
    },
  );

  const inLibrary = (url: string) => {
    const snapshot = library();
    return snapshot && snapshot.list === list() && snapshot.viewer === viewerId() && snapshot.urls.has(url);
  };

  return (
    <PublicDiscoverPage title={list()?.name ?? "Starter list"}>
      <a class="text-sm font-medium text-brand underline-offset-4 hover:underline" href="/discover">
        Back to Discover
      </a>
      <Show when={!current()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={current()?.kind === "error"}>
        <div class="mt-6 space-y-3">
          <FormAlert>We couldn’t load this starter list.</FormAlert>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      </Show>
      <Show when={current()?.kind === "missing"}>
        <h1 class="mt-6 text-page font-semibold">This starter list is unavailable</h1>
      </Show>
      <Show when={list()} keyed>
        {(detail) => (
          <>
            <header class="my-6 flex flex-wrap items-end justify-between gap-5 border-b border-line pb-6">
              <div class="space-y-2">
                <h1 class="text-page font-semibold tracking-tight">{detail.name}</h1>
                <p class="text-muted">{detail.description}</p>
                <p class="text-sm text-muted">{detail.total} problems · Curated by Practice</p>
              </div>
              <Show when={viewerId()} keyed>
                {(viewer) => (
                  <PeopleCopyTopicButton
                    copyTopic={() => viewerId() === viewer ? actions.copy(detail.slug) : Promise.resolve("unavailable")}
                    onCopied={() => setLibraryRefresh((value) => value + 1)}
                  />
                )}
              </Show>
              <Show when={auth.status() !== "checking" && !viewerId()}>
                <a class="ui-button" data-variant="primary" href={loginPathWithReturn(publicStarterListPath(detail.slug), paths.login())}>
                  Sign in to copy
                </a>
              </Show>
            </header>
            <ul class="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface" aria-label="Problems">
              <For each={detail.problems}>
                {(problem) => (
                  <li class="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 p-4">
                    <a class="inline-flex min-h-9 items-center font-medium text-brand underline-offset-4 hover:underline" href={problem.url} target="_blank" rel="noopener noreferrer">
                      {problem.title}<span class="sr-only"> (opens in a new tab)</span>
                    </a>
                    <div class="flex flex-wrap items-center gap-3 text-sm text-muted">
                      <PlatformMark slug={problem.platformSlug} />
                      <Show when={problem.difficulty}><span>{problem.difficulty}</span></Show>
                      <Show when={inLibrary(problem.url)}><span class="text-brand">In your library</span></Show>
                    </div>
                  </li>
                )}
              </For>
            </ul>
          </>
        )}
      </Show>
    </PublicDiscoverPage>
  );
}
