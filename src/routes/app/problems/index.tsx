import { Title } from "@solidjs/meta";
import { WorkspacePageHeader } from "../../../components/app/WorkspacePageHeader";
import { WorkspaceContentState } from "../../../components/app/WorkspaceContentState";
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
  untrack,
} from "solid-js";
import {
  LibraryProgressStrip,
  type ProgressLoadStatus,
} from "../../../components/problems/LibraryProgressStrip";
import { ProblemBrowseFiltersSection } from "../../../components/problems/ProblemBrowseFiltersSection";
import { ProblemLibraryRow } from "../../../components/problems/ProblemLibraryRow";
import { Button } from "../../../components/ui/Button";
import { LoadingPlaceholder } from "../../../components/ui/LoadingPlaceholder";
import { useAuth } from "../../../lib/auth/context";
import {
  createProblemsApi,
  type ListProblemsQuery,
  type ProblemResponse,
} from "../../../lib/api/modules/problems.api";
import {
  createProgressApi,
  type ProgressCounts,
} from "../../../lib/api/modules/progress.api";
import { createTopicsApi, type TopicResponse } from "../../../lib/api/modules/topics.api";
import {
  applyCompletionUpdate,
  nextCompletionStatus,
} from "../../../lib/problems/completion-actions";
import {
  browseClearHref,
  hasActiveBrowseFilters,
  parseBrowseSearch,
} from "../../../lib/problems/browse-query";
import { topicIdFromSearch } from "../../../lib/problems/form-state";
import {
  problemFormMessage,
  problemListMessage,
  progressMessage,
} from "../../../lib/problems/messages";
import { problemNewPath, problemsBrowseHref } from "../../../lib/problems/paths";
import { DiscoverIdeasPanel } from "../../../components/discover/DiscoverIdeasPanel";

type ListStatus = "idle" | "loading" | "ready" | "unavailable";

type ListMeta = {
  page: number;
  pageSize: number;
  total: number;
};

export default function ProblemsIndex() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const api = createProblemsApi(auth.productClient);
  const topicsApi = createTopicsApi(auth.productClient);
  const progressApi = createProgressApi(auth.productClient);

  const listQuery = createMemo(() => parseBrowseSearch(location.search));
  const filterTopicId = createMemo(() => topicIdFromSearch(location.search));

  const [items, setItems] = createSignal<ProblemResponse[]>([]);
  const [listMeta, setListMeta] = createSignal<ListMeta>({
    page: 1,
    pageSize: 25,
    total: 0,
  });
  const [listStatus, setListStatus] = createSignal<ListStatus>("idle");
  const [hasListSnapshot, setHasListSnapshot] = createSignal(false);
  const showingPreviousResults = () => hasListSnapshot() && items().length > 0 && listStatus() !== "ready";
  const [listMessage, setListMessage] = createSignal<string | undefined>();

  const [topics, setTopics] = createSignal<TopicResponse[]>([]);
  const [topicsLoading, setTopicsLoading] = createSignal(true);
  const [topicsTruncated, setTopicsTruncated] = createSignal(false);

  const [deleteTarget, setDeleteTarget] = createSignal<ProblemResponse | undefined>();
  const [deletePending, setDeletePending] = createSignal(false);
  const [deleteError, setDeleteError] = createSignal<string | undefined>();

  const [statusPendingId, setStatusPendingId] = createSignal<string | undefined>();
  const [statusError, setStatusError] = createSignal<
    { id: string; message: string } | undefined
  >();

  const [progressStatus, setProgressStatus] = createSignal<ProgressLoadStatus>("idle");
  const [overallProgress, setOverallProgress] = createSignal<ProgressCounts | undefined>();
  const [progressError, setProgressError] = createSignal<string | undefined>();

  let listAbort: AbortController | undefined;
  let progressGeneration = 0;
  let topicsGeneration = 0;
  onCleanup(() => { listAbort?.abort(); progressGeneration++; topicsGeneration++; });

  let deleteDialogRef: HTMLDialogElement | undefined;

  async function loadProgress() {
    const version = ++progressGeneration;
    setProgressStatus("loading");
    setProgressError(undefined);
    try {
      const data = await progressApi.getSummaries();
      if (version !== progressGeneration) return;
      setOverallProgress(data.overall);
      setProgressStatus("ready");
    } catch (error) {
      if (version !== progressGeneration) return;
      // Keep the last confirmed progress summary visible if a background read fails.
      setProgressStatus("error");
      setProgressError(progressMessage(error));
    }
  }

  const totalPages = createMemo(() => {
    const meta = listMeta();
    if (meta.total === 0) return 1;
    return Math.max(1, Math.ceil(meta.total / meta.pageSize));
  });

  async function loadTopics() {
    const version = ++topicsGeneration;
    setTopicsLoading(true);
    try {
      const result = await topicsApi.list({ page: 1, pageSize: 100 });
      if (version !== topicsGeneration) return;
      setTopics(result.items);
      setTopicsTruncated(result.meta.total > result.items.length);
    } catch {
      if (version === topicsGeneration) setTopics([]);
    } finally {
      if (version === topicsGeneration) setTopicsLoading(false);
    }
  }

  async function loadList(query = untrack(listQuery)) {
    listAbort?.abort();
    const controller = new AbortController();
    listAbort = controller;
    setListStatus("loading");
    setListMessage(undefined);
    try {
      const result = await api.list(query, controller.signal);
      if (controller.signal.aborted) return;
      setItems(result.items);
      setHasListSnapshot(true);
      setListMeta({
        page: result.meta.page,
        pageSize: result.meta.pageSize,
        total: result.meta.total,
      });
      setListStatus("ready");
    } catch (error) {
      if (controller.signal.aborted) return;
      if (!hasListSnapshot()) {
        setItems([]);
        setListMeta((prev) => ({ ...prev, total: 0 }));
      }
      setListStatus("unavailable");
      setListMessage(problemListMessage(error));
    }
  }

  createEffect(
    () => [auth.status(), listQuery()] as const,
    ([status, query]) => {
      if (status !== "authenticated") {
        listAbort?.abort();
        setHasListSnapshot(false);
        setItems([]);
        setListStatus("idle");
        return;
      }
      void loadList(query);
    },
  );

  createEffect(
    () => auth.status(),
    (status) => {
      if (status !== "authenticated") {
        progressGeneration++;
        topicsGeneration++;
        setOverallProgress(undefined);
        setTopics([]);
        setTopicsTruncated(false);
        setProgressStatus("idle");
        setTopicsLoading(false);
        return;
      }
      void loadTopics();
      void loadProgress();
    },
  );

  createEffect(
    () => deleteTarget(),
    (target) => {
      const dialog = deleteDialogRef;
      if (!dialog) return;
      if (target) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) dialog.close();
    },
  );

  function applyBrowse(query: ListProblemsQuery) {
    navigate(problemsBrowseHref(query), { scroll: false, replace: false });
  }

  function setPage(page: number) {
    applyBrowse({ ...listQuery(), page });
  }

  function openDelete(problem: ProblemResponse) {
    if (listStatus() !== "ready") return;
    setDeleteError(undefined);
    setDeleteTarget(problem);
  }

  function closeDelete() {
    if (deletePending()) return;
    setDeleteTarget(undefined);
    setDeleteError(undefined);
  }

  // A problem mutation can change both filtered membership and aggregate progress.
  // These reads are independent: a failed list refresh must not suppress progress refresh.
  async function refreshAfterProblemMutation() {
    await Promise.all([loadList(), loadProgress()]);
  }

  async function toggleCompletion(problem: ProblemResponse) {
    if (statusPendingId() || listStatus() !== "ready") return;
    setStatusPendingId(problem.id);
    setStatusError((current) =>
      current?.id === problem.id ? undefined : current,
    );
    try {
      const updated = await applyCompletionUpdate(
        api,
        problem.id,
        nextCompletionStatus(problem.status),
      );
      setItems((prev) =>
        prev.map((row) => (row.id === updated.id ? updated : row)),
      );
      await refreshAfterProblemMutation();
    } catch (error) {
      setStatusError({
        id: problem.id,
        message: problemFormMessage(error),
      });
    } finally {
      setStatusPendingId((current) =>
        current === problem.id ? undefined : current,
      );
    }
  }

  async function confirmDelete() {
    const problem = deleteTarget();
    if (!problem || deletePending() || listStatus() !== "ready") return;
    setDeletePending(true);
    setDeleteError(undefined);
    try {
      await api.delete(problem.id);
      setDeleteTarget(undefined);
      await refreshAfterProblemMutation();
    } catch (error) {
      setDeleteError(problemFormMessage(error));
    } finally {
      setDeletePending(false);
    }
  }

  const addHref = () =>
    filterTopicId() ? problemNewPath(filterTopicId()) : problemNewPath();

  const singleTopicForIdeas = createMemo(() => {
    const q = listQuery();
    const topicId =
      q.topicIds?.length === 1
        ? q.topicIds[0]
        : q.topicId && !(q.topicIds && q.topicIds.length > 0)
          ? q.topicId
          : undefined;
    if (!topicId) return undefined;
    return topics().find((t) => t.id === topicId);
  });

  const showTopicBanner = () => {
    const topicId = filterTopicId();
    if (!topicId) return false;
    const query = listQuery();
    if (query.topicIds?.length) return false;
    return (
      !query.q &&
      !query.status &&
      !query.platform &&
      query.untagged !== "true" &&
      query.page === 1 &&
      query.pageSize === 25 &&
      query.sort === "createdAt" &&
      query.order === "desc"
    );
  };

  return (
    <>
      <Title>Library — Practice</Title>
      <WorkspacePageHeader class="mb-8" eyebrow="Coding practice" title="Your problem library" description="Find, organize and revisit your saved problems." metadata={<LibraryProgressStrip
            loadStatus={progressStatus}
            overall={overallProgress}
            errorMessage={progressError}
            matchingTotal={() =>
              listStatus() === "ready" ? listMeta().total : undefined
            }
            listReady={() => listStatus() === "ready"}
          />} actions={<a class="ui-button" data-variant="primary" href={addHref()}>Add problem</a>} />

      <Show when={showTopicBanner()}>
        <p class="mb-4 text-sm text-muted">
          Filtered by topic.{" "}
          <a
            class="text-brand underline-offset-4 hover:underline"
            href={browseClearHref()}
          >
            Show all
          </a>
        </p>
      </Show>

      <Show when={singleTopicForIdeas()}>
        {(topic) => (
          <div class="mb-4">
            <DiscoverIdeasPanel
              topicId={topic().id}
              topicName={topic().name}
              normalizedName={topic().name.trim().toLocaleLowerCase("en-US")}
            />
          </div>
        )}
      </Show>

      <section aria-label="Saved problems" class="rounded-panel border border-line bg-surface">
        <div class="rounded-t-panel border-b border-line bg-surface p-4 sm:p-5">
          <ProblemBrowseFiltersSection
            searchKey={location.search}
            topics={topics}
            topicsLoading={topicsLoading}
            topicsTruncated={topicsTruncated}
            clearHref={browseClearHref()}
            onApply={applyBrowse}
          />
        </div>

        <div class="p-4 sm:p-5">
        <Show when={showingPreviousResults()}>
          <div class="mb-4 rounded-control border border-line bg-surface-muted px-3 py-3 text-sm text-muted" role={listStatus() === "unavailable" ? "alert" : "status"}>
            <Show when={listStatus() === "loading"} fallback={
              <div class="flex flex-wrap items-center justify-between gap-3">
                <span>Could not update results: {listMessage()}. Showing the previous results, which may not match the selected filters.</span>
                <Button variant="secondary" onClick={() => void loadList()}>Retry</Button>
              </div>
            }>
              Updating results… The list below is from your previous filter and is temporarily read-only.
            </Show>
          </div>
        </Show>
        <Switch>
          <Match when={(listStatus() === "loading" || listStatus() === "idle") && !hasListSnapshot()}>
            <LoadingPlaceholder variant="row" lines={3} />
          </Match>
          <Match when={listStatus() === "unavailable" && !hasListSnapshot()}>
            <WorkspaceContentState inset kind="error" title="Could not load problems" description={listMessage()} actions={<><Button variant="secondary" onClick={() => void loadList()}>Try again</Button><Show when={hasActiveBrowseFilters(location.search)}><a class="ui-button" data-variant="ghost" href={browseClearHref()}>Clear filters</a></Show></>} />
          </Match>
          <Match
            when={
              listStatus() === "ready" &&
              listMeta().total === 0 &&
              !hasActiveBrowseFilters(location.search)
            }
          >
            <WorkspaceContentState inset title="No problems yet." description="Save a problem you want to solve or revisit. Use topics to organize your practice." actions={<a class="ui-button" data-variant="primary" href={addHref()}>Add your first problem</a>} />
          </Match>
          <Match
            when={
              listStatus() === "ready" &&
              listMeta().total === 0 &&
              hasActiveBrowseFilters(location.search)
            }
          >
            <WorkspaceContentState inset title="No problems match these filters." description="Try a different search or remove filters to see more problems." actions={<a class="ui-button" data-variant="secondary" href={browseClearHref()}>Clear filters</a>} />
          </Match>
          <Match when={(listStatus() === "ready" || showingPreviousResults()) && listMeta().total > 0}>
            <ul class="-mx-4 divide-y divide-line sm:-mx-5" inert={showingPreviousResults()} aria-busy={listStatus() === "loading" ? "true" : "false"}>
              <For each={items()}>
                {(problem) => (
                  <ProblemLibraryRow
                    problem={problem}
                    statusPending={statusPendingId() === problem.id}
                    actionsDisabled={showingPreviousResults() || statusPendingId() !== undefined}
                    statusErrorMessage={
                      statusError()?.id === problem.id
                        ? statusError()!.message
                        : undefined
                    }
                    onToggleCompletion={() => void toggleCompletion(problem)}
                    onDelete={() => openDelete(problem)}
                  />
                )}
              </For>
            </ul>

            <div class="workspace-collection-footer mt-3">
              <p class="text-sm text-muted tabular-nums" role="status">
                {showingPreviousResults() ? "Previous results: " : ""}
                {totalPages() > 1 ? `Page ${listMeta().page} of ${totalPages()} · ` : ""}{listMeta().total} {listMeta().total === 1 ? "result" : "results"}
              </p>
              <Show when={totalPages() > 1}>
              <div class="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  disabled={showingPreviousResults() || listMeta().page <= 1}
                  onClick={() => setPage(listMeta().page - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  disabled={showingPreviousResults() || listMeta().page >= totalPages()}
                  onClick={() => setPage(listMeta().page + 1)}
                >
                  Next
                </Button>
              </div>
              </Show>
            </div>
          </Match>
        </Switch>
        </div>
      </section>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-problem-list-title"
        class="w-full max-w-md rounded-panel border border-line bg-surface p-6 shadow-panel backdrop:bg-ink/40"
        onCancel={(event) => {
          event.preventDefault();
          closeDelete();
        }}
        onClose={closeDelete}
      >
        <h2 id="delete-problem-list-title" class="text-section font-semibold">
          Delete problem?
        </h2>
        <p class="mt-3 text-sm text-muted">
          This permanently removes{" "}
          <span class="font-medium text-body">{deleteTarget()?.title}</span> from your library.
          Your topics stay; only links from this problem to those topics are removed.
        </p>
        <Show when={deleteError()}>
          <p class="mt-3 text-sm text-danger" role="alert">
            {deleteError()}
          </p>
        </Show>
        <div class="mt-6 flex flex-wrap gap-3">
          <Button variant="danger" disabled={deletePending()} onClick={() => void confirmDelete()}>
            {deletePending() ? "Deleting…" : "Delete problem"}
          </Button>
          <Button variant="secondary" disabled={deletePending()} onClick={closeDelete}>
            Cancel
          </Button>
        </div>
      </dialog>
    </>
  );
}