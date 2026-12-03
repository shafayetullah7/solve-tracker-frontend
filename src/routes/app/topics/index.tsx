import { Title } from "@solidjs/meta";
import { WorkspacePageHeader } from "../../../components/app/WorkspacePageHeader";
import { WorkspaceContentState } from "../../../components/app/WorkspaceContentState";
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
import { TopicsManageList } from "../../../components/topics/TopicsManageList";
import { TopicSortNav } from "../../../components/topics/TopicSortNav";
import { Button } from "../../../components/ui/Button";
import { FormAlert } from "../../../components/ui/FormAlert";
import { FormField, formFieldControlAttrs } from "../../../components/ui/FormField";
import { Panel } from "../../../components/ui/Panel";
import { useAuth } from "../../../lib/auth/context";
import { discoverCopy } from "../../../lib/discover/copy";
import { trackDiscoverEvent } from "../../../lib/discover/track";
import { isDiscoverOff, isDiscoverFullEnabled } from "../../../lib/discover/flag";
import { createDiscoverApi } from "../../../lib/api/modules/discover.api";
import { TopicCommunityHint } from "../../../components/topics/TopicCommunityHint";
import { createProfileApi } from "../../../lib/api/modules/profile.api";
import { createProgressApi, type TopicProgress } from "../../../lib/api/modules/progress.api";
import { createTopicsApi, type TopicResponse } from "../../../lib/api/modules/topics.api";
import type { PracticeVisibility } from "../../../components/profile/ProfilePracticeVisibilityPanel";
import { TopicShareControl } from "../../../components/topics/TopicShareControl";
import { ConfirmDialog } from "../../../components/ui/ConfirmDialog";
import type { DashboardTopicSortMode } from "../../../lib/dashboard/sort-dashboard-topics";
import { progressMessage } from "../../../lib/problems/messages";
import {
  summarizeTopicsLibrary,
  topicProgressById,
  topicProgressForItem,
} from "../../../lib/problems/progress-display";
import { createFormState } from "../../../lib/forms/create-form-state";
import { focusFirstInvalid } from "../../../lib/forms/focus-first-invalid";
import { validateTopicName } from "../../../lib/forms/validate-topic";
import { topicFormMessage } from "../../../lib/topics/messages";

type ListStatus = "idle" | "loading" | "ready" | "unavailable";

const pulse = "motion-safe:animate-pulse rounded bg-surface-muted";

function TopicsListSkeleton() {
  return (
    <ul
      class="divide-y divide-line rounded-panel border border-line bg-surface shadow-panel"
      role="status"
      aria-label="Loading"
    >
      <For each={[0, 1, 2]}>
        {() => (
          <li class="px-5 py-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0 flex-1 space-y-2">
                <div class={`h-5 w-40 ${pulse}`} />
                <div class={`h-2 w-full ${pulse}`} />
                <div class={`h-4 w-32 ${pulse}`} />
              </div>
              <div class="flex gap-2">
                <div class={`h-11 w-24 ${pulse}`} />
                <div class={`h-11 w-20 ${pulse}`} />
              </div>
            </div>
          </li>
        )}
      </For>
    </ul>
  );
}

export default function TopicsIndex() {
  const auth = useAuth();
  const api = createTopicsApi(auth.productClient);
  const discoverApi = createDiscoverApi(auth.productClient);
  const profileApi = createProfileApi(auth.productClient);
  const progressApi = createProgressApi(auth.productClient);
  const [topicHints, setTopicHints] = createSignal(
    new Map<string, { topicKey: string; practicerCount: number; publicListCount: number; topicName: string }>(),
  );
  const [practiceVisibility, setPracticeVisibility] =
    createSignal<PracticeVisibility>("private");
  const [shareTopicsConfirmOpen, setShareTopicsConfirmOpen] = createSignal(false);
  const [shareTopicsPending, setShareTopicsPending] = createSignal(false);
  const [shareStatsByTopic, setShareStatsByTopic] = createSignal(
    new Map<string, { views: number; copies: number }>(),
  );
  const createForm = createFormState("topic");
  const renameForm = createFormState("topic");

  const [items, setItems] = createSignal<TopicResponse[]>([]);
  const [topicProgress, setTopicProgress] = createSignal<Map<string, TopicProgress>>(
    new Map(),
  );
  const [progressLoadMessage, setProgressLoadMessage] = createSignal<
    string | undefined
  >();
  const [listStatus, setListStatus] = createSignal<ListStatus>("idle");
  const [listMessage, setListMessage] = createSignal<string | undefined>();
  const [hasLoadedList, setHasLoadedList] = createSignal(false);
  const [listRefreshing, setListRefreshing] = createSignal(false);
  const [truncatedTotal, setTruncatedTotal] = createSignal(false);
  const [sortMode, setSortMode] = createSignal<DashboardTopicSortMode>("default");
  let listGeneration = 0;
  let progressGeneration = 0;
  let discoveryGeneration = 0;
  let visibilityGeneration = 0;

  const [createName, setCreateName] = createSignal("");

  const [editingId, setEditingId] = createSignal<string | undefined>();
  const [renameValue, setRenameValue] = createSignal("");

  const [deleteTarget, setDeleteTarget] = createSignal<TopicResponse | undefined>();
  const [deletePending, setDeletePending] = createSignal(false);
  const [deleteError, setDeleteError] = createSignal<string>();
  let deleteDialogRef: HTMLDialogElement | undefined;

  const progressRows = createMemo(() =>
    items().map((topic) => topicProgressForItem(topic, topicProgress())),
  );

  const listPanelDescription = createMemo(() => {
    if (listStatus() === "ready" && items().length > 0) {
      return `${summarizeTopicsLibrary(progressRows())}. Rename or remove topics you no longer need.`;
    }
    return "Rename or remove topics you no longer need.";
  });

  async function loadProgress() {
    const version = ++progressGeneration;
    setProgressLoadMessage(undefined);
    try {
      const data = await progressApi.getSummaries();
      if (version !== progressGeneration) return;
      setTopicProgress(topicProgressById(data.topics));
    } catch (error) {
      if (version !== progressGeneration) return;
      // Do not erase the last known summary when a background refresh fails.
      setProgressLoadMessage(progressMessage(error));
    }
  }

  async function loadShareStats() {
    if (!isDiscoverFullEnabled()) return;
    const version = discoveryGeneration;
    try {
      const stats = await profileApi.getShareStats();
      const map = new Map<string, { views: number; copies: number }>();
      for (const row of stats.topics) {
        map.set(row.topicId, { views: row.views, copies: row.copies });
      }
      if (version === discoveryGeneration) setShareStatsByTopic(map);
    } catch {
      if (version === discoveryGeneration) setShareStatsByTopic(new Map());
    }
  }

  async function loadTopicHints() {
    if (!isDiscoverFullEnabled()) return;
    const version = discoveryGeneration;
    try {
      const res = await discoverApi.topicHints();
      const map = new Map<
        string,
        { topicKey: string; practicerCount: number; publicListCount: number; topicName: string }
      >();
      for (const item of res.items) {
        map.set(item.topicId, {
          topicKey: item.topicKey,
          practicerCount: item.practicerCount,
          publicListCount: item.publicListCount,
          topicName: item.topicName,
        });
      }
      if (version === discoveryGeneration) setTopicHints(map);
    } catch {
      if (version === discoveryGeneration) setTopicHints(new Map());
    }
  }

  async function loadList() {
    const version = ++listGeneration;
    // Read once for this request, without subscribing the calling effect.
    const retain = untrack(hasLoadedList);
    if (retain) setListRefreshing(true);
    else setListStatus("loading");
    setListMessage(undefined);
    try {
      const result = await api.list({ page: 1, pageSize: 100 });
      if (version !== listGeneration) return;
      setItems(result.items);
      setTruncatedTotal(result.meta.total > result.items.length);
      setHasLoadedList(true);
      setListStatus("ready");
    } catch (error) {
      if (version !== listGeneration) return;
      if (!retain) {
        setItems([]);
        setListStatus("unavailable");
      }
      setListMessage(topicFormMessage(error));
    } finally {
      if (version === listGeneration) setListRefreshing(false);
    }
  }

  // Revalidate only resources affected by a confirmed topic mutation.
  // Keep independent reads concurrent and do not treat refresh failures as mutation failures.
  async function refreshTopics(options: { progress?: boolean; discovery?: boolean } = {}) {
    const requests: Promise<void>[] = [loadList()];
    if (options.progress) requests.push(loadProgress());
    if (options.discovery) {
      discoveryGeneration++;
      requests.push(loadTopicHints(), loadShareStats());
    }
    await Promise.all(requests);
  }

  async function loadPracticeVisibility() {
    if (isDiscoverOff()) return;
    const version = ++visibilityGeneration;
    try {
      const profile = await profileApi.getProfile();
      if (version === visibilityGeneration) setPracticeVisibility(profile.practiceVisibility);
    } catch {
      if (version === visibilityGeneration) setPracticeVisibility("private");
    }
  }

  createEffect(
    () => auth.status(),
    (status) => {
      if (status !== "authenticated") {
        listGeneration++;
        progressGeneration++;
        discoveryGeneration++;
        visibilityGeneration++;
        setPracticeVisibility("private");
        setItems([]);
        setTopicProgress(new Map());
        setTopicHints(new Map());
        setShareStatsByTopic(new Map());
        setListStatus("idle");
        setHasLoadedList(false);
        setListRefreshing(false);
        setListMessage(undefined);
        return;
      }
      void refreshTopics({ progress: true, discovery: true });
      void loadPracticeVisibility();
    },
  );

  onCleanup(() => { listGeneration++; progressGeneration++; discoveryGeneration++; visibilityGeneration++; });

  async function enableTopicSharing() {
    setShareTopicsPending(true);
    try {
      const profile = await profileApi.patchProfile({ practiceVisibility: "topics" });
      setPracticeVisibility(profile.practiceVisibility);
      setShareTopicsConfirmOpen(false);
    } finally {
      setShareTopicsPending(false);
    }
  }

  async function patchTopicShare(
    topicId: string,
    input: Parameters<ReturnType<typeof createTopicsApi>["patch"]>[1],
  ) {
    await api.patch(topicId, input);
    if (input.isPublic) {
      trackDiscoverEvent("discover_share_visibility_save", "topics");
    }
    await refreshTopics({ discovery: true });
  }

  createEffect(
    () => [deleteTarget()] as const,
    ([target]) => {
      const dialog = deleteDialogRef;
      if (!dialog) return;
      if (target) {
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) dialog.close();
    },
  );

  async function onCreate(event: Event) {
    event.preventDefault();
    if (createForm.pending()) return;
    const formEl = event.currentTarget as HTMLFormElement;
    const clientErrors = validateTopicName({ name: createName() });
    if (Object.keys(clientErrors).length > 0) {
      createForm.applyClientErrors(clientErrors);
      focusFirstInvalid(formEl);
      return;
    }
    createForm.beginSubmit();
    createForm.setPending(true);
    const name = createName().trim();
    try {
      await api.create({ name });
      setCreateName("");
      createForm.resetErrors();
      await refreshTopics({ progress: true, discovery: true });
    } catch (error) {
      createForm.applyApiError(error);
      focusFirstInvalid(formEl);
    } finally {
      createForm.setPending(false);
    }
  }

  function startRename(topic: TopicResponse) {
    setEditingId(topic.id);
    setRenameValue(topic.name);
    renameForm.resetErrors();
  }

  function cancelRename() {
    setEditingId(undefined);
    setRenameValue("");
    renameForm.resetErrors();
  }

  async function onRenameSave(topicId: string, formEl: HTMLFormElement | undefined) {
    if (renameForm.pending()) return;
    const clientErrors = validateTopicName({ name: renameValue() });
    if (Object.keys(clientErrors).length > 0) {
      renameForm.applyClientErrors(clientErrors);
      focusFirstInvalid(formEl);
      return;
    }
    renameForm.beginSubmit();
    renameForm.setPending(true);
    const name = renameValue().trim();
    try {
      await api.rename(topicId, { name });
      cancelRename();
      // Renaming changes labels and discovery metadata, not solved counts.
      await refreshTopics({ discovery: true });
    } catch (error) {
      renameForm.applyApiError(error);
      focusFirstInvalid(formEl);
    } finally {
      renameForm.setPending(false);
    }
  }

  function openDelete(topic: TopicResponse) {
    setDeleteError(undefined);
    setDeleteTarget(topic);
  }

  function closeDelete() {
    if (deletePending()) return;
    setDeleteTarget(undefined);
  }

  async function confirmDelete() {
    const topic = deleteTarget();
    if (!topic || deletePending()) return;
    setDeletePending(true);
    setDeleteError(undefined);
    try {
      await api.delete(topic.id);
      setDeleteTarget(undefined);
      await refreshTopics({ progress: true, discovery: true });
    } catch (error) {
      setDeleteError(topicFormMessage(error));
      setDeleteTarget(undefined);
      // A failed delete does not invalidate topics or progress.
    } finally {
      setDeletePending(false);
    }
  }

  return (
    <>
      <Title>Topics — Practice</Title>
      <Show when={deleteError()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
      <WorkspacePageHeader class="mb-8" eyebrow="Coding practice" title="Your topics" description="Build collections of problems and follow your progress in each subject." />

      <div class="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] xl:items-start">
        <div class="min-w-0 space-y-4">
          <Panel title="Add a topic" description="Create a label for future problems.">
            <form class="space-y-4" novalidate onSubmit={onCreate}>
              <FormField
                id="topic-create-name"
                label="Topic name"
                hint="1–100 characters."
                error={createForm.fieldErrors().name}
              >
                <input
                  class="ui-field"
                  value={createName()}
                  onInput={(event) => {
                    setCreateName(event.currentTarget.value);
                    createForm.clearField("name");
                  }}
                  {...formFieldControlAttrs({
                    id: "topic-create-name",
                    hint: "1–100 characters.",
                    error: createForm.fieldErrors().name,
                  })}
                />
              </FormField>
              <Show when={createForm.formBanner()}>
                <FormAlert variant="error" retryAfter={createForm.retryAfter()}>
                  {createForm.formBanner()}
                </FormAlert>
              </Show>
              <Button type="submit" disabled={createForm.pending()}>
                {createForm.pending() ? "Creating…" : "Create topic"}
              </Button>
            </form>
          </Panel>

        <Show when={!isDiscoverOff() && practiceVisibility() !== "topics"}>
          <div class="mb-4 rounded-panel border border-line bg-surface-muted/40 px-4 py-3">
            <p class="text-sm text-muted">{discoverCopy("topics.sharingOffBanner")}</p>
            <Button
              type="button"
              class="mt-2"
              variant="secondary"
              onClick={() => setShareTopicsConfirmOpen(true)}
            >
              {discoverCopy("topics.shareTopicsCta")}
            </Button>
          </div>
        </Show>
        </div>
        <Panel
          title="Topics"
          description={listPanelDescription()}
          actions={
            <Show when={listStatus() === "ready" && items().length > 0}>
              <TopicSortNav value={sortMode()} onChange={setSortMode} />
            </Show>
          }
        >
          <Show when={listRefreshing()}>
            <p class="mb-4 text-sm text-muted" role="status">Updating topics… Existing results remain available.</p>
          </Show>
          <Show when={listStatus() === "ready" && listMessage() && !listRefreshing()}>
            <div class="mb-4 flex flex-wrap items-center gap-2 text-sm text-danger" role="alert">
              <span>Could not refresh topics: {listMessage()}</span>
              <Button variant="secondary" onClick={() => void loadList()}>Retry refresh</Button>
            </div>
          </Show>
          <Show when={progressLoadMessage()}>
            <p class="mb-4 text-sm text-muted" role="status">
              {progressLoadMessage()}
            </p>
          </Show>
          <Switch>
            <Match when={listStatus() === "loading" || listStatus() === "idle"}>
              <TopicsListSkeleton />
            </Match>
            <Match when={listStatus() === "unavailable"}>
              <WorkspaceContentState inset kind="error" title="Could not load topics" description={listMessage()} actions={<Button variant="secondary" onClick={() => void loadList()}>Try again</Button>} />
            </Match>
            <Match when={listStatus() === "ready" && items().length === 0}>
              <WorkspaceContentState inset title="No topics yet." description="Create a topic to start organizing your practice." actions={<a class="ui-button" data-variant="secondary" href="#topic-create-name">Add a topic</a>} />
            </Match>
            <Match when={listStatus() === "ready" && items().length > 0}>
              <Show when={truncatedTotal()}>
                <p class="mb-4 text-sm text-muted" role="status">
                  Showing the first 100 topics. More exist in your library.
                </p>
              </Show>
              <TopicsManageList
                items={items()}
                progressById={topicProgress()}
                progressUnavailable={Boolean(progressLoadMessage())}
                sortMode={sortMode()}
                editingId={editingId()}
                renameValue={renameValue()}
                renameFieldError={renameForm.fieldErrors().name}
                renameFormBanner={renameForm.formBanner()}
                renameRetryAfter={renameForm.retryAfter()}
                renamePending={renameForm.pending()}
                onRenameValueInput={setRenameValue}
                onRenameClearField={() => renameForm.clearField("name")}
                onStartRename={startRename}
                onCancelRename={cancelRename}
                onRenameSave={(topicId, formEl) => void onRenameSave(topicId, formEl)}
                onOpenDelete={openDelete}
                shareControl={
                  isDiscoverOff()
                    ? undefined
                    : (topic) => (
                        <TopicShareControl
                          topicId={topic.id}
                          name={topic.name}
                          isPublic={topic.isPublic}
                          description={topic.description}
                          ownerVisibility={practiceVisibility()}
                          onPatch={patchTopicShare}
                        />
                      )
                }
                rowFooter={
                  isDiscoverFullEnabled()
                    ? (topic) => {
                        const hint = createMemo(() => topicHints().get(topic.id));
                        const stats = createMemo(() => shareStatsByTopic().get(topic.id));
                        const visibleStats = createMemo(() => {
                          const value = stats();
                          return topic.isPublic && value && value.views + value.copies > 0
                            ? value
                            : undefined;
                        });
                        return (
                          <Show when={hint() || visibleStats()}>
                            <div class="space-y-1">
                              <Show when={visibleStats()}>
                                {(value) => (
                                  <p class="text-caption text-muted">
                                    {discoverCopy("topics.shareStatsRow", {
                                      views: value().views,
                                      copies: value().copies,
                                    })}
                                  </p>
                                )}
                              </Show>
                              <Show when={hint()}>
                                {(value) => (
                                  <TopicCommunityHint
                                    topicName={value().topicName}
                                    topicKey={value().topicKey}
                                    practicerCount={value().practicerCount}
                                    publicListCount={value().publicListCount}
                                  />
                                )}
                              </Show>
                            </div>
                          </Show>
                        );
                      }
                    : undefined
                }
              />
            </Match>
          </Switch>
        </Panel>
      </div>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-topic-title"
        class="w-full max-w-md rounded-panel border border-line bg-surface p-6 shadow-panel backdrop:bg-ink/40"
        onCancel={(event) => {
          event.preventDefault();
          closeDelete();
        }}
        onClose={closeDelete}
      >
        <h2 id="delete-topic-title" class="text-section font-semibold">
          Delete topic?
        </h2>
        <p class="mt-3 text-sm text-muted">
          This removes the topic{" "}
          <span class="font-medium text-body">{deleteTarget()?.name}</span> from your library.
          Saved problems stay in your library; only their links to this topic are removed.
        </p>
        <div class="mt-6 flex flex-wrap gap-3">
          <Button variant="danger" disabled={deletePending()} onClick={() => void confirmDelete()}>
            {deletePending() ? "Deleting…" : "Delete topic"}
          </Button>
          <Button variant="secondary" disabled={deletePending()} onClick={closeDelete}>
            Cancel
          </Button>
        </div>
      </dialog>
      <ConfirmDialog
        open={shareTopicsConfirmOpen()}
        title="Share topics on your practice profile?"
        description={discoverCopy("visibility.optionTopicsHint")}
        confirmLabel={discoverCopy("topics.shareTopicsCta")}
        pending={shareTopicsPending()}
        onConfirm={() => void enableTopicSharing()}
        onCancel={() => {
          if (shareTopicsPending()) return;
          setShareTopicsConfirmOpen(false);
        }}
      />
    </>
  );
}