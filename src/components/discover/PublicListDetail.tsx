import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { PublicDiscoverPage } from "./PublicDiscoverPage";
import { PeopleCopyTopicButton } from "../people/PeopleCopyTopicButton";
import { PlatformMark } from "../platforms/PlatformMark";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/FormAlert";
import { LoadingPlaceholder } from "../ui/LoadingPlaceholder";
import { ApiError } from "../../lib/api/errors";
import type { StarterList } from "../../lib/api/modules/starter-catalog.api";
import { useAuth } from "../../lib/auth/context";
import { loginPathWithReturn } from "../../lib/auth/forms";
import type { CopyTopicResponse } from "../../lib/api/modules/people.api";
import { paths } from "../../router";

type ListDetail = Omit<StarterList, "slug"> & { credit?: { label: string; href: string }; revision?: string };

type LoadState =
  | { slug: string; kind: "ready"; list: ListDetail }
  | { slug: string; kind: "missing" | "error" };

export function PublicListDetail(props: {
  id: string;
  section: string;
  backHref: string;
  href: (id: string) => string;
  detail: (id: string, signal: AbortSignal) => Promise<ListDetail>;
  library: (id: string, signal: AbortSignal) => Promise<{ urls: string[] }>;
  copy: (id: string, list: ListDetail) => Promise<CopyTopicResponse | "unavailable">;
}) {
  const auth = useAuth();
  const slug = () => props.id;
  const viewerId = () => auth.status() === "authenticated" ? auth.user()?.id : undefined;
  const [attempt, setAttempt] = createSignal(0);
  const [state, setState] = createSignal<LoadState>();
  const [libraryRefresh, setLibraryRefresh] = createSignal(0);
  const [library, setLibrary] = createSignal<{ list: ListDetail; viewer: string; urls: Set<string> }>();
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
      void props.detail(key, controller.signal).then(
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
      void props.library(slug(), controller.signal).then(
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
    <PublicDiscoverPage title={list()?.name ?? props.section}>
      <a class="text-sm font-medium text-brand underline-offset-4 hover:underline" href={props.backHref}>
        Back to {props.section}
      </a>
      <Show when={!current()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={current()?.kind === "error"}>
        <div class="mt-6 space-y-3">
          <FormAlert>We couldn’t load this list.</FormAlert>
          <Button variant="secondary" onClick={() => setAttempt((value) => value + 1)}>Try again</Button>
        </div>
      </Show>
      <Show when={current()?.kind === "missing"}>
        <h1 class="mt-6 text-page font-semibold">This list is unavailable</h1>
      </Show>
      <Show when={list()} keyed>
        {(detail) => (
          <>
            <header class="my-6 flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
              <div class="min-w-0 space-y-2 wrap-anywhere">
                <h1 class="text-page font-semibold tracking-tight">{detail.name}</h1>
                <p class="max-w-prose text-muted">{detail.description}</p>
                <p class="text-sm text-muted">{detail.total} problems · <Show when={detail.credit} fallback="Curated by Practice">
                  {(credit) => <a class="text-brand underline-offset-4 hover:underline" href={credit().href}>{credit().label}</a>}
                </Show></p>
              </div>
              <Show when={viewerId()} keyed>
                {(viewer) => (
                  <PeopleCopyTopicButton
                    copyTopic={() => viewerId() === viewer ? props.copy(slug(), detail) : Promise.resolve("unavailable")}
                    onCopied={() => setLibraryRefresh((value) => value + 1)}
                  />
                )}
              </Show>
              <Show when={auth.status() !== "checking" && !viewerId()}>
                <a class="ui-button" data-variant="primary" href={loginPathWithReturn(props.href(slug()), paths.login())}>
                  Sign in to copy
                </a>
              </Show>
            </header>
            <ul class="divide-y divide-line overflow-hidden rounded-panel border border-line bg-surface" aria-label="Problems">
              <For each={detail.problems}>
                {(problem) => (
                  <li class="flex flex-col gap-1 p-4 wrap-anywhere sm:flex-row sm:items-center sm:justify-between sm:gap-x-5">
                    <a class="inline-flex min-h-9 min-w-0 items-center self-start font-medium sm:self-auto text-brand underline-offset-4 hover:underline" href={problem.url} target="_blank" rel="noopener noreferrer">
                      {problem.title}<span class="sr-only"> (opens in a new tab)</span>
                    </a>
                    <div class="flex shrink-0 flex-wrap items-center gap-3 text-sm text-muted">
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
