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
} from "../../../lib/api/modules/learning-guides.api";
import {
  libraryPageHref,
  librarySearchHref,
  libraryTabHref,
  parseLibrarySearch,
} from "../../../lib/learning/library-query";
import { learningGuidePath, learningImportPath, learningNewGuidePath } from "../../../lib/learning/paths";
import { resumeHrefForGuide } from "../../../lib/learning/resume-guide";
import { IconArchive, IconGlobe, IconGuides, IconLock, IconMore } from "../../../icons";
import { ProgressBar } from "../../ui/ProgressBar";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { WorkspaceContentState } from "../../app/WorkspaceContentState";
import { LoadingPlaceholder } from "../../ui/LoadingPlaceholder";

type LearningGuidesApi = ReturnType<typeof createLearningGuidesApi>;

type GuideLibraryRow = {
  guide: GuideResponse;
  resumeHref: string;
  resumeLabel: "Continue" | "Open guide";
  progress: GuideListResponse["items"][number]["summary"]["progress"];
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
  // Archiving a public guide unpublishes it, so that case asks first.
  const [archivePublic, setArchivePublic] = createSignal<GuideResponse>();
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

    const rows: GuideLibraryRow[] = body.items.map((guide) => {
      const { href, label } = resumeHrefForGuide(guide.id, guide.summary.resumeNodeId, null);
      return {
        guide, resumeHref: href, resumeLabel: label,
        progress: guide.summary.progress,
        nextTitle: guide.summary.nextTitle ?? undefined,
        lastActivityAt: guide.summary.lastActivityAt,
      };
    });
    setItems(rows);
    setMeta(body.meta);
    setHasListSnapshot(true);
    setSnapshotStatus(query.status === "archived" ? "archived" : "active");
    setLoadStatus("ready");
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
      // One refresh path: the effect owns cancellation and the current filters.
      setRetryVersion((value) => value + 1);
    } catch (cause: unknown) {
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
          class="inline-flex rounded-panel border border-line-soft bg-surface p-1"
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
                  <li class="flex min-w-0 flex-col gap-4 rounded-panel border border-line-soft bg-surface p-5 transition-colors duration-150 hover:border-brand/40 motion-reduce:transition-none">
                    <div class="flex items-start gap-3">
                      <div class="flex size-11 shrink-0 items-center justify-center rounded-control bg-brand-soft text-brand"><IconGuides class="h-6 w-6" /></div>
                      <div class="min-w-0 flex-1">
                        <a class="block break-words [overflow-wrap:anywhere] text-lg font-semibold leading-snug tracking-tight text-ink hover:text-brand hover:underline" href={learningGuidePath(row.guide.id)}>{row.guide.title}</a>
                        <Show when={row.guide.publishedAt} fallback={<span class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-muted"><IconLock class="h-3.5 w-3.5" />Private</span>}>
                          <span class="mt-1 inline-flex items-center gap-1 text-xs font-medium text-success"><IconGlobe class="h-3.5 w-3.5" />Public</span>
                        </Show>
                        <Show when={row.guide.description} fallback={<p class="mt-1 text-sm text-muted/70">No description yet</p>}><p class="mt-1 line-clamp-3 break-words text-sm text-muted">{row.guide.description}</p></Show>
                      </div>
                    </div>
                    <div class="space-y-2">
                      <Show when={row.progress && row.progress.totalRequired > 0 && row.progress.percent !== null} fallback={<p class="text-xs text-muted">{"No required steps yet"}</p>}>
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
                    <div class="mt-auto flex flex-wrap items-center gap-2 border-t border-line-soft pt-3">
                      <Show when={row.lastActivityAt}><p class="w-full text-xs text-muted">Last studied {new Date(row.lastActivityAt!).toLocaleDateString()}</p></Show>
                      <a class="ui-button" data-variant="primary" href={displayedStatusTab() === "archived" ? learningGuidePath(row.guide.id) : row.resumeHref}>{displayedStatusTab() === "archived" ? "Open guide" : row.resumeLabel}</a>
                      <a class="ui-button" data-variant="ghost" href={learningGuidePath(row.guide.id)}>Overview</a>
                      <Show when={displayedStatusTab() === "archived"} fallback={
                        // Archiving is occasional; keep it out of the way of Continue/Overview.
                        <details class="relative ml-auto" onKeyDown={(event) => {
                          if (event.key !== "Escape" || !event.currentTarget.open) return;
                          event.preventDefault();
                          event.currentTarget.open = false;
                          event.currentTarget.querySelector("summary")?.focus();
                        }}>
                          <summary class="ui-button min-w-11 list-none cursor-pointer justify-center px-2 [&::-webkit-details-marker]:hidden" data-variant="ghost"
                            aria-label={`More actions for ${row.guide.title}`} title="More actions">
                            <IconMore class="h-5 w-5" />
                          </summary>
                          <div class="absolute bottom-full right-0 z-20 mb-1 min-w-40 rounded-control border border-line bg-surface p-1 shadow-panel">
                            <Button type="button" variant="ghost" class="w-full justify-start" disabled={showingPreviousResults() || lifecyclePendingId() !== undefined} onClick={() => {
                              if (row.guide.publishedAt) setArchivePublic(row.guide);
                              else void runLifecycle(row.guide, "archive");
                            }}>
                              <IconArchive class="h-4 w-4 shrink-0" />{lifecyclePendingId() === row.guide.id ? "Updating…" : "Archive"}
                            </Button>
                          </div>
                        </details>
                      }>
                        <Button type="button" variant="ghost" disabled={showingPreviousResults() || lifecyclePendingId() !== undefined} onClick={() => void runLifecycle(row.guide, "unarchive")}>
                          {lifecyclePendingId() === row.guide.id ? "Updating…" : "Unarchive"}
                        </Button>
                      </Show>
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
                  {showingPreviousResults() ? "Previous results: " : ""}<Show when={pages() > 1}>Page {showingPreviousResults() ? m.page : currentPage()} of {pages()} · </Show>{m.total} guide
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
      <ConfirmDialog open={Boolean(archivePublic())} title="Archive this public guide?"
        description="Archiving unpublishes it: readers lose access right away. If you unarchive it later, it stays private until you publish it again."
        confirmLabel="Archive and unpublish" pending={lifecyclePendingId() !== undefined} pendingLabel="Archiving…"
        onCancel={() => setArchivePublic(undefined)}
        onConfirm={() => {
          const guide = archivePublic();
          if (guide) void runLifecycle(guide, "archive").finally(() => setArchivePublic(undefined));
        }} />
    </div>
  );
}