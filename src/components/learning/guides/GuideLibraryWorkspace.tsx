import { useLocation, useNavigate } from "@solidjs/router";
import type { JSX } from "@solidjs/web";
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
  type LibraryStatus,
} from "../../../lib/learning/library-query";
import { learningGuidePath, learningImportPath, learningNewGuidePath } from "../../../lib/learning/paths";
import { resumeHrefForGuide } from "../../../lib/learning/resume-guide";
import { IconArchive, IconGlobe, IconGuides, IconLock, IconMore, IconTrash } from "../../../icons";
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

type GuideAction = "archive" | "unarchive" | "delete" | "restore" | "purge";

const TRASH_RETENTION_DAYS = 30;
const DAY_MS = 86_400_000;

/** Whole days left before a trashed guide can no longer be restored. */
export function trashDaysLeft(deletedAt: string, now = Date.now()): number {
  const expires = new Date(deletedAt).getTime() + TRASH_RETENTION_DAYS * DAY_MS;
  return Math.max(0, Math.ceil((expires - now) / DAY_MS));
}

/** The typed confirmation must match the title exactly, ignoring outer spaces. */
export function purgeConfirmationMatches(typed: string, title: string): boolean {
  return typed.trim().length > 0 && typed.trim() === title.trim();
}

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
  const [deleteTarget, setDeleteTarget] = createSignal<GuideResponse>();
  const [purgeTarget, setPurgeTarget] = createSignal<GuideResponse>();
  const [purgeConfirmation, setPurgeConfirmation] = createSignal("");
  const [hasListSnapshot, setHasListSnapshot] = createSignal(false);
  const [snapshotStatus, setSnapshotStatus] = createSignal<LibraryStatus>("active");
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
    setSnapshotStatus(query.status ?? "active");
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

  async function runLifecycle(guide: GuideResponse, action: GuideAction) {
    if (lifecyclePendingId() || loadStatus() !== "ready") return;
    setActionError(undefined);
    setLifecyclePendingId(guide.id);
    const input = { expectedMetadataRevision: guide.metadataRevision, operationId: crypto.randomUUID() };
    try {
      if (action === "delete") await props.api.remove(guide.id, input);
      else if (action === "purge") await props.api.purge(guide.id, input);
      else await props.api.lifecycle(guide.id, { action, ...input });
      // One refresh path: the effect owns cancellation and the current filters.
      setRetryVersion((value) => value + 1);
    } catch (cause: unknown) {
      setActionError(cause instanceof Error ? cause.message : "Could not update guide.");
      // A failed permanent delete usually means the guide changed elsewhere
      // (restored, edited); show the current state instead of a stale card.
      if (action === "purge") setRetryVersion((value) => value + 1);
    } finally {
      setLifecyclePendingId(undefined);
    }
  }

  function closePurge() {
    setPurgeTarget(undefined);
    setPurgeConfirmation("");
  }

  const actionsDisabled = () => showingPreviousResults() || lifecyclePendingId() !== undefined;
  const pendingLabel = (guide: GuideResponse, label: string) =>
    lifecyclePendingId() === guide.id ? "Updating…" : label;

  // Occasional actions live in a menu, out of the way of Continue/Overview.
  function MoreMenu(menuProps: { guide: GuideResponse; children: JSX.Element }) {
    return (
      <details class="relative ml-auto" onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}>
        <summary class="ui-button min-w-11 list-none cursor-pointer justify-center px-2 [&::-webkit-details-marker]:hidden" data-variant="ghost"
          aria-label={`More actions for ${menuProps.guide.title}`} title="More actions">
          <IconMore class="h-5 w-5" />
        </summary>
        <div class="absolute bottom-full right-0 z-20 mb-1 min-w-40 rounded-control border border-line bg-surface p-1 shadow-panel">
          {menuProps.children}
        </div>
      </details>
    );
  }

  function DeleteMenuItem(itemProps: { guide: GuideResponse }) {
    return (
      <Button type="button" variant="ghost" class="w-full justify-start text-danger" disabled={actionsDisabled()}
        onClick={() => setDeleteTarget(itemProps.guide)}>
        <IconTrash class="h-4 w-4 shrink-0" />Delete
      </Button>
    );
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
          <a
            class="ui-button inline-flex min-h-11 px-4"
            data-variant={statusTab() === "deleted" ? "primary" : "ghost"}
            aria-current={statusTab() === "deleted" ? "page" : undefined}
            href={libraryTabHref("deleted", listQuery())}
          >
            Trash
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
                title={listQuery().search?.trim() ? "No guides match your search." : statusTab() === "archived" ? "No archived guides." : statusTab() === "deleted" ? "Trash is empty." : "You have no guides yet."}
                description={listQuery().search?.trim() ? "Try another search or clear the current search." : statusTab() === "archived" ? "Archived guides will appear here." : statusTab() === "deleted" ? `Deleted guides stay here for ${TRASH_RETENTION_DAYS} days, then can no longer be restored.` : "Build a learning path for any subject or bring an existing curriculum into Practice."}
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
                        <Show when={displayedStatusTab() !== "deleted"} fallback={<p class="break-words [overflow-wrap:anywhere] text-lg font-semibold leading-snug tracking-tight text-ink">{row.guide.title}</p>}>
                          <a class="block break-words [overflow-wrap:anywhere] text-lg font-semibold leading-snug tracking-tight text-ink hover:text-brand hover:underline" href={learningGuidePath(row.guide.id)}>{row.guide.title}</a>
                        </Show>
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
                      <Switch>
                        <Match when={displayedStatusTab() === "deleted"}>
                          <Show when={row.guide.deletedAt}>
                            {(deletedAt) => (
                              <p class="w-full text-xs text-muted">
                                Deleted {new Date(deletedAt()).toLocaleDateString()} · {trashDaysLeft(deletedAt())} {trashDaysLeft(deletedAt()) === 1 ? "day" : "days"} left to restore
                              </p>
                            )}
                          </Show>
                          <Button type="button" variant="primary" disabled={actionsDisabled()} onClick={() => void runLifecycle(row.guide, "restore")}>
                            {pendingLabel(row.guide, "Restore")}
                          </Button>
                          <Button type="button" variant="ghost" class="ml-auto text-danger" disabled={actionsDisabled()} onClick={() => setPurgeTarget(row.guide)}>
                            <IconTrash class="h-4 w-4 shrink-0" />Delete permanently
                          </Button>
                        </Match>
                        <Match when={displayedStatusTab() === "archived"}>
                          <Show when={row.lastActivityAt}><p class="w-full text-xs text-muted">Last studied {new Date(row.lastActivityAt!).toLocaleDateString()}</p></Show>
                          <a class="ui-button" data-variant="primary" href={learningGuidePath(row.guide.id)}>Open guide</a>
                          <Button type="button" variant="ghost" disabled={actionsDisabled()} onClick={() => void runLifecycle(row.guide, "unarchive")}>
                            {pendingLabel(row.guide, "Unarchive")}
                          </Button>
                          <MoreMenu guide={row.guide}><DeleteMenuItem guide={row.guide} /></MoreMenu>
                        </Match>
                        <Match when={displayedStatusTab() === "active"}>
                          <Show when={row.lastActivityAt}><p class="w-full text-xs text-muted">Last studied {new Date(row.lastActivityAt!).toLocaleDateString()}</p></Show>
                          <a class="ui-button" data-variant="primary" href={row.resumeHref}>{row.resumeLabel}</a>
                          <a class="ui-button" data-variant="ghost" href={learningGuidePath(row.guide.id)}>Overview</a>
                          <MoreMenu guide={row.guide}>
                            <Button type="button" variant="ghost" class="w-full justify-start" disabled={actionsDisabled()} onClick={() => {
                              if (row.guide.publishedAt) setArchivePublic(row.guide);
                              else void runLifecycle(row.guide, "archive");
                            }}>
                              <IconArchive class="h-4 w-4 shrink-0" />{pendingLabel(row.guide, "Archive")}
                            </Button>
                            <DeleteMenuItem guide={row.guide} />
                          </MoreMenu>
                        </Match>
                      </Switch>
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
      <ConfirmDialog open={Boolean(deleteTarget())} title="Move this guide to Trash?"
        description={deleteTarget()?.publishedAt
          ? `It is unpublished right away, so readers lose access. You can restore it from Trash for ${TRASH_RETENTION_DAYS} days; it stays private until you publish it again.`
          : `You can restore it from Trash for ${TRASH_RETENTION_DAYS} days.`}
        confirmLabel={deleteTarget()?.publishedAt ? "Unpublish and move to Trash" : "Move to Trash"} confirmTone="danger"
        pending={lifecyclePendingId() !== undefined} pendingLabel="Deleting…"
        onCancel={() => setDeleteTarget(undefined)}
        onConfirm={() => {
          const guide = deleteTarget();
          if (guide) void runLifecycle(guide, "delete").finally(() => setDeleteTarget(undefined));
        }} />
      <ConfirmDialog open={Boolean(purgeTarget())} title="Delete this guide permanently?"
        description="This cannot be undone. The guide and everything in it are erased for good."
        confirmLabel="Delete permanently" confirmTone="danger"
        confirmDisabled={!purgeConfirmationMatches(purgeConfirmation(), purgeTarget()?.title ?? "")}
        pending={lifecyclePendingId() !== undefined} pendingLabel="Deleting…"
        onCancel={closePurge}
        onConfirm={() => {
          const guide = purgeTarget();
          if (!guide || !purgeConfirmationMatches(purgeConfirmation(), guide.title)) return;
          void runLifecycle(guide, "purge").finally(closePurge);
        }}>
        <ul class="mt-3 list-disc space-y-1 pl-5 text-label text-muted">
          <li>All lessons, steps and their content</li>
          <li>Your progress, notes, checklist ticks and quiz attempts</li>
          <li>Images stay in your media library until media cleanup removes unused ones</li>
        </ul>
        <label class="mt-4 block text-label font-medium text-ink" for="guide-purge-confirmation">
          Type <span class="font-semibold break-words [overflow-wrap:anywhere]">{purgeTarget()?.title}</span> to confirm
        </label>
        <input id="guide-purge-confirmation" class="ui-field mt-2 w-full" autocomplete="off" spellcheck="false"
          value={purgeConfirmation()} disabled={lifecyclePendingId() !== undefined}
          onInput={(event) => setPurgeConfirmation(event.currentTarget.value)} />
      </ConfirmDialog>
    </div>
  );
}