import { useLocation, useNavigate } from "@solidjs/router";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  Match,
  onCleanup,
  Show,
  Switch,
} from "solid-js";
import type {
  createLearningGuidesApi,
  GuideListResponse,
  GuideResponse,
  TreeResponse,
} from "../../../lib/api/modules/learning-guides.api";
import {
  libraryPageHref,
  librarySearchHref,
  libraryTabHref,
  parseLibrarySearch,
} from "../../../lib/learning/library-query";
import { learningGuidePath, learningImportPath, learningNewGuidePath } from "../../../lib/learning/paths";
import { resumeHrefForGuide } from "../../../lib/learning/resume-guide";
import { IconGuides } from "../../../icons";
import { ProgressBar } from "../../ui/ProgressBar";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { WorkspaceContentState } from "../../app/WorkspaceContentState";
import { LoadingPlaceholder } from "../../ui/LoadingPlaceholder";

type LearningGuidesApi = ReturnType<typeof createLearningGuidesApi>;

type GuideLibraryRow = {
  guide: GuideResponse;
  resumeHref: string;
  resumeLabel: "Continue" | "Open guide";
  progress?: TreeResponse["progress"];
  progressPending?: boolean;
  nextTitle?: string;
  lastActivityAt?: string | null;
};

type LoadStatus = "idle" | "loading" | "ready" | "error";

const SEARCH_DEBOUNCE_MS = 300;

type GuideLibraryWorkspaceProps = {
  api: LearningGuidesApi;
  authStatus: () => string;
};

function totalPages(meta: GuideListResponse["meta"]): number {
  return Math.max(1, Math.ceil(meta.total / meta.pageSize));
}

export function GuideLibraryWorkspace(props: GuideLibraryWorkspaceProps) {
  const location = useLocation();
  const navigate = useNavigate();

  const listQuery = createMemo(() => parseLibrarySearch(location.search));

  const [loadStatus, setLoadStatus] = createSignal<LoadStatus>("idle");
  const [hasListSnapshot, setHasListSnapshot] = createSignal(false);
  const [snapshotStatus, setSnapshotStatus] = createSignal<"active" | "archived">("active");
  const showingPreviousResults = () => hasListSnapshot() && items().length > 0 && loadStatus() !== "ready";
  const [items, setItems] = createSignal<GuideLibraryRow[]>([]);
  const [meta, setMeta] = createSignal<GuideListResponse["meta"] | undefined>();
  const [loadError, setLoadError] = createSignal<string | undefined>();
  const [actionError, setActionError] = createSignal<string | undefined>();
  const [searchDraft, setSearchDraft] = createSignal("");
  const [lifecyclePendingId, setLifecyclePendingId] = createSignal<string | undefined>();

  let listAbort: AbortController | undefined;
  let searchDebounce: ReturnType<typeof setTimeout> | undefined;

  createEffect(
    () => location.search,
    (search) => {
      if (searchDebounce) clearTimeout(searchDebounce);
      setSearchDraft(parseLibrarySearch(search).search ?? "");
    },
  );

  async function loadList(signal: AbortSignal, query: ReturnType<typeof parseLibrarySearch>, api: LearningGuidesApi) {
    const body = await api.list(query, signal);
    if (signal.aborted) return;

    // Limit enrichment concurrency until the API can return a library summary.
    const rows: GuideLibraryRow[] = body.items.map((guide) => ({
      guide,
      resumeHref: learningGuidePath(guide.id),
      resumeLabel: "Open guide",
      progressPending: true,
    }));
    setItems(rows.slice());
    setMeta(body.meta);
    setHasListSnapshot(true);
    setSnapshotStatus(query.status === "archived" ? "archived" : "active");
    setLoadStatus("ready");
    for (let offset = 0; offset < body.items.length; offset += 4) {
      if (signal.aborted) return;
      const batch = await Promise.all(body.items.slice(offset, offset + 4).map(async (guide) => {
        const [enrollmentResult, treeResult] = await Promise.allSettled([
          api.enrollment(guide.id, signal),
          api.tree(guide.id, signal),
        ]);
        const enrollment = enrollmentResult.status === "fulfilled" ? enrollmentResult.value : undefined;
        const tree = treeResult.status === "fulfilled" ? treeResult.value : undefined;
        const saved = enrollment?.resumeNodeId ?? null;
        const resume = tree ? tree.nodes.find((node) => node.id === saved) : undefined;
        const next = resume ?? tree?.nodes.find((node) => !node.completed && node.required) ?? tree?.nodes[0];
        const resumeId = tree ? next?.id ?? null : saved;
        const { href, label } = resumeHrefForGuide(guide.id, resumeId, null);
        return { guide, resumeHref: href, resumeLabel: label, progress: tree?.progress, nextTitle: next?.title, lastActivityAt: enrollment?.lastActivityAt };
      }));
      if (signal.aborted) return;
      rows.splice(offset, batch.length, ...batch);
      setItems(rows.slice());
    }
    if (signal.aborted) return;
  }

  const [retryVersion, setRetryVersion] = createSignal(0);

  createEffect(
    () => [props.authStatus(), location.search, retryVersion(), props.api] as const,
    ([authStatus, search, , api]) => {
      if (authStatus !== "authenticated") {
        listAbort?.abort();
        setItems([]);
        setMeta(undefined);
        setHasListSnapshot(false);
        setLoadStatus("idle");
        return;
      }

      listAbort?.abort();
      const controller = new AbortController();
      listAbort = controller;

      setLoadStatus("loading");
      setLoadError(undefined);

      void loadList(controller.signal, parseLibrarySearch(search), api).catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setLoadStatus("error");
        setLoadError(cause instanceof Error ? cause.message : "Could not load guides.");
        if (!hasListSnapshot()) {
          setItems([]);
          setMeta(undefined);
        }
      });

      return () => controller.abort();
    },
  );

  onCleanup(() => {
    listAbort?.abort();
    if (searchDebounce) clearTimeout(searchDebounce);
  });

  function scheduleSearchNavigate(value: string) {
    if (searchDebounce) clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      const href = librarySearchHref(listQuery(), value);
      navigate(href);
    }, SEARCH_DEBOUNCE_MS);
  }

  async function runLifecycle(guide: GuideResponse, action: "archive" | "unarchive") {
    if (lifecyclePendingId() || loadStatus() !== "ready") return;
    setActionError(undefined);
    setLifecyclePendingId(guide.id);
    try {
      await props.api.lifecycle(guide.id, {
        action,
        expectedMetadataRevision: guide.metadataRevision,
        operationId: crypto.randomUUID(),
      });
      listAbort?.abort();
      const controller = new AbortController();
      listAbort = controller;
      setLoadStatus("loading");
      await loadList(controller.signal, listQuery(), props.api);
    } catch (cause: unknown) {
      setRetryVersion((value) => value + 1);
      setActionError(cause instanceof Error ? cause.message : "Could not update guide.");
    } finally {
      setLifecyclePendingId(undefined);
    }
  }

  const pages = () => (meta() ? totalPages(meta()!) : 1);
  const currentPage = () => listQuery().page ?? 1;
  const statusTab = () => listQuery().status ?? "active";
  const displayedStatusTab = () => showingPreviousResults() ? snapshotStatus() : statusTab();

  return (
    <div class="space-y-4">
      <Show when={actionError()}>
        {(message) => <FormAlert variant="error">{message()}</FormAlert>}
      </Show>

      <div class="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div class="flex-1 space-y-2">
          <label class="block text-label font-medium text-ink" for="guide-library-search">
            Search guides
          </label>
          <input
            id="guide-library-search"
            type="search"
            class="ui-field w-full max-w-md"
            placeholder="Search your learning journeys…"
            value={searchDraft()}
            onInput={(event) => {
              const value = event.currentTarget.value;
              setSearchDraft(value);
              scheduleSearchNavigate(value);
            }}
          />
        </div>
        <nav
          aria-label="Guide library filter"
          class="inline-flex rounded-panel border border-line bg-surface p-1"
        >
          <a
            class="ui-button inline-flex min-h-11 px-4"
            data-variant={statusTab() === "active" ? "primary" : "ghost"}
            aria-current={statusTab() === "active" ? "page" : undefined}
            href={libraryTabHref("active", listQuery())}
          >
            Active
          </a>
          <a
            class="ui-button inline-flex min-h-11 px-4"
            data-variant={statusTab() === "archived" ? "primary" : "ghost"}
            aria-current={statusTab() === "archived" ? "page" : undefined}
            href={libraryTabHref("archived", listQuery())}
          >
            Archived
          </a>
        </nav>
      </div>

      <Show when={showingPreviousResults()}>
        <div class="rounded-control border border-line bg-surface-muted px-3 py-3 text-sm text-muted" role={loadStatus() === "error" ? "alert" : "status"}>
          <Show when={loadStatus() === "loading"} fallback={
            <div class="flex flex-wrap items-center justify-between gap-3">
              <span>Could not update guides: {loadError()}. Showing the previous results, which may not match the selected filters.</span>
              <Button variant="secondary" onClick={() => setRetryVersion((value) => value + 1)}>Retry</Button>
            </div>
          }>
            Updating guides… Previous results are temporarily read-only.
          </Show>
        </div>
      </Show>
      <Switch>
        <Match when={(loadStatus() === "loading" || loadStatus() === "idle") && !showingPreviousResults()}>
          <LoadingPlaceholder variant="block" />
        </Match>
        <Match when={loadStatus() === "error" && !showingPreviousResults()}>
          <WorkspaceContentState kind="error" title="Could not load guides" description={loadError()} actions={<Button variant="secondary" onClick={() => setRetryVersion((value) => value + 1)}>Try again</Button>} />
        </Match>
        <Match when={loadStatus() === "ready" || showingPreviousResults()}>
          <Show
            when={items().length > 0}
            fallback={
              <WorkspaceContentState
                title={listQuery().search?.trim() ? "No guides match your search." : statusTab() === "archived" ? "No archived guides." : "You have no guides yet."}
                description={listQuery().search?.trim() ? "Try another search or clear the current search." : statusTab() === "archived" ? "Archived guides will appear here." : "Build a learning path for any subject or bring an existing curriculum into Practice."}
                icon={<IconGuides class="h-6 w-6" />}
                actions={<><Show when={listQuery().search?.trim()}><a class="ui-button" data-variant="secondary" href={librarySearchHref(listQuery(), "")}>Clear search</a></Show><Show when={!listQuery().search?.trim() && statusTab() === "active"}><a class="ui-button" data-variant="primary" href={learningNewGuidePath()}>New guide</a><a class="ui-button" data-variant="secondary" href={learningImportPath()}>Import guide</a></Show></>}
              />
            }
          >
            <ul class="grid min-w-0 gap-4 workspace-guide-grid" inert={showingPreviousResults()} aria-busy={loadStatus() === "loading" ? "true" : "false"}>
              <For each={items()}>
                {(row) => (
                  <li class="flex min-w-0 flex-col gap-4 rounded-panel border border-line bg-surface p-5 transition-colors hover:border-brand/40">
                    <div class="flex items-start gap-3">
                      <div class="flex size-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand"><IconGuides class="h-6 w-6" /></div>
                      <div class="min-w-0 flex-1">
                        <a class="block break-words [overflow-wrap:anywhere] text-lg font-semibold tracking-tight hover:text-brand hover:underline" href={learningGuidePath(row.guide.id)}>{row.guide.title}</a>
                        <Show when={row.guide.description}><p class="mt-1 line-clamp-3 break-words text-sm text-muted">{row.guide.description}</p></Show>
                      </div>
                    </div>
                    <div class="space-y-2">
                      <Show when={row.progress && row.progress.totalRequired > 0 && row.progress.percent !== null} fallback={<p class="text-xs text-muted">{row.progressPending ? "Loading progress…" : row.progress ? "No required steps yet" : "Progress unavailable"}</p>}>
                        <div class="flex flex-wrap justify-between gap-2 text-xs text-muted">
                          <span>{row.progress?.completedRequired} / {row.progress?.totalRequired} required steps</span>
                          <span class="font-semibold tabular-nums text-ink">{row.progress?.percent}%</span>
                        </div>
                        <ProgressBar value={row.progress?.percent ?? 0} label="Required guide steps completed" />
                      </Show>
                    </div>
                    <Show when={row.nextTitle && displayedStatusTab() === "active"}>
                      <div class="rounded-control bg-surface-muted px-3 py-3">
                        <p class="text-xs font-medium uppercase tracking-wide text-muted">Resume step</p>
                        <p class="mt-1 break-words text-sm font-medium">{row.nextTitle}</p>
                      </div>
                    </Show>
                    <div class="mt-auto flex flex-wrap items-center gap-2 border-t border-line pt-3">
                      <Show when={row.lastActivityAt}><p class="w-full text-xs text-muted">Last studied {new Date(row.lastActivityAt!).toLocaleDateString()}</p></Show>
                      <a class="ui-button" data-variant="primary" href={displayedStatusTab() === "archived" ? learningGuidePath(row.guide.id) : row.resumeHref}>{displayedStatusTab() === "archived" ? "Open guide" : row.resumeLabel}</a>
                      <a class="ui-button" data-variant="ghost" href={learningGuidePath(row.guide.id)}>Overview</a>
                      <Button type="button" variant="ghost" disabled={showingPreviousResults() || lifecyclePendingId() !== undefined} onClick={() => void runLifecycle(row.guide, displayedStatusTab() === "archived" ? "unarchive" : "archive")}>
                        {lifecyclePendingId() === row.guide.id ? "Updating…" : displayedStatusTab() === "archived" ? "Unarchive" : "Archive"}
                      </Button>
                    </div>
                  </li>
                )}
              </For>
            </ul>
          </Show>

          <div inert={showingPreviousResults()}>
          <Show when={meta()} keyed>
            {(m) => (
              <Show when={m.total > 0}>
              <nav
                class="workspace-collection-footer"
                aria-label="Guide library pagination"
              >
                <p class="text-sm text-muted">
                  {showingPreviousResults() ? "Previous results: " : ""}Page {showingPreviousResults() ? m.page : currentPage()} of {pages()} · {m.total} guide
                  {m.total === 1 ? "" : "s"}
                </p>
                <div class="flex gap-2">
                  <Show when={currentPage() > 1}>
                    <a
                      class="ui-button inline-flex min-h-11"
                      data-variant="secondary"
                      href={libraryPageHref(listQuery(), currentPage() - 1)}
                    >
                      Previous
                    </a>
                  </Show>
                  <Show when={currentPage() < pages()}>
                    <a
                      class="ui-button inline-flex min-h-11"
                      data-variant="secondary"
                      href={libraryPageHref(listQuery(), currentPage() + 1)}
                    >
                      Next
                    </a>
                  </Show>
                </div>
              </nav>
              </Show>
            )}
          </Show>
          </div>
        </Match>
      </Switch>
    </div>
  );
}