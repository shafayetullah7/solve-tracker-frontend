import { Meta, Title } from "@solidjs/meta";
import { useBeforeLeave, useParams } from "@solidjs/router";
import { createEffect, createSignal, Match, onCleanup, Show, Switch, untrack } from "solid-js";
import { AppPageContainer } from "../../../../../components/app/AppPageContainer";
import { LearningFeatureGate } from "../../../../../components/learning/LearningFeatureGate";
import { StudyShell } from "../../../../../components/learning/study/StudyShell";
import { FormAlert } from "../../../../../components/ui/FormAlert";
import { Button } from "../../../../../components/ui/Button";
import { LoadingPlaceholder } from "../../../../../components/ui/LoadingPlaceholder";
import { useAuth } from "../../../../../lib/auth/context";
import { reconcileStudyTree } from "../../../../../lib/learning/reconcile-study-tree";
import {
  createLearningGuidesApi,
  type GuideResponse,
  type NodeContentResponse,
  type TreeResponse,
} from "../../../../../lib/api/modules/learning-guides.api";

type LoadStatus = "idle" | "loading" | "ready" | "error";

export default function LearningStudyPage() {
  const params = useParams<{ guideId: string; nodeId: string }>();
  const auth = useAuth();
  const api = createLearningGuidesApi(auth.productClient);

  const [status, setStatus] = createSignal<LoadStatus>("idle");
  const [guide, setGuide] = createSignal<GuideResponse>();
  const [tree, setTree] = createSignal<TreeResponse>();
  const [content, setContent] = createSignal<NodeContentResponse>();
  const [contentForNode, setContentForNode] = createSignal<string>();
  const [contentLoading, setContentLoading] = createSignal(true);
  const [contentError, setContentError] = createSignal<string>();
  const [error, setError] = createSignal<string>();
  const [resumeWarning, setResumeWarning] = createSignal<string>();
  const [completePending, setCompletePending] = createSignal(false);
  const [notesUnsafe, setNotesUnsafe] = createSignal(false);
  const [retry, setRetry] = createSignal(0);
  const node = () => tree()?.nodes.find((item) => item.id === params.nodeId);
  const visibleContent = () => contentForNode() === params.nodeId ? content() : undefined;
  // Async responses check the current route once; they must not create reactive dependencies.
  const matchesGuide = (guideId: string) => untrack(() => params.guideId === guideId);
  const matchesNode = (guideId: string, nodeId: string) =>
    untrack(() => params.guideId === guideId && params.nodeId === nodeId);

  let workspaceAbort: AbortController | undefined;
  let contentAbort: AbortController | undefined;
  let resumeAbort: AbortController | undefined;
  let refreshAbort: AbortController | undefined;
  let contentRefreshAbort: AbortController | undefined;
  let focusRefreshTimer: ReturnType<typeof setTimeout> | undefined;
  let workspaceGeneration = 0;
  let contentGeneration = 0;

  /** The guide/tree have a longer lifetime than an individual study step. */
  async function loadGuide(guideId: string, signal: AbortSignal, generation: number) {
    try {
      const [guideRow, treeRow] = await Promise.all([api.get(guideId, signal), api.tree(guideId, signal)]);
      if (signal.aborted || generation !== workspaceGeneration || !matchesGuide(guideId)) return;
      setGuide(guideRow);
      setTree(treeRow);
      setStatus("ready");
    } catch (cause: unknown) {
      if (signal.aborted || generation !== workspaceGeneration || !matchesGuide(guideId)) return;
      setError(cause instanceof Error ? cause.message : "Could not open this guide.");
      setStatus("error");
    }
  }

  async function recordResume(guideId: string, nodeId: string, structureRevision: string, signal: AbortSignal, generation: number) {
    resumeAbort?.abort();
    const controller = new AbortController();
    resumeAbort = controller;
    try {
      await api.resume(guideId, {
        nodeId, expectedStructureRevision: structureRevision, operationId: crypto.randomUUID(),
      }, controller.signal);
      if (!signal.aborted && !controller.signal.aborted && generation === contentGeneration && matchesNode(guideId, nodeId))
        setResumeWarning(undefined);
    } catch {
      if (!signal.aborted && !controller.signal.aborted && generation === contentGeneration && matchesNode(guideId, nodeId))
        setResumeWarning("Your reading position could not be saved. You can still study this step.");
    }
  }

  /** Only the selected node's content changes on same-guide navigation. */
  async function loadNodeContent(guideId: string, nodeId: string, signal: AbortSignal, generation: number) {
    try {
      const row = await api.nodeContent(guideId, nodeId, signal);
      if (signal.aborted || generation !== contentGeneration || !matchesNode(guideId, nodeId)) return;
      setContent(row);
      setContentForNode(nodeId);
      setContentLoading(false);
    } catch (cause: unknown) {
      if (signal.aborted || generation !== contentGeneration || !matchesNode(guideId, nodeId)) return;
      setContentError(cause instanceof Error ? cause.message : "Could not load this step.");
      setContentLoading(false);
    }
  }

  /** Non-destructive refresh: never hide the study shell when progress changes. */
  async function refreshGuideTree(guideId: string) {
    refreshAbort?.abort();
    const controller = new AbortController();
    refreshAbort = controller;
    try {
      const updated = await api.tree(guideId, controller.signal);
      if (!controller.signal.aborted && matchesGuide(guideId)) setTree((previous) => reconcileStudyTree(previous, updated));
    } catch (cause: unknown) {
      if (!controller.signal.aborted && matchesGuide(guideId))
        setError(cause instanceof Error ? cause.message : "Could not refresh curriculum progress.");
    }
  }

  async function refreshVisibleContent(guideId: string, nodeId: string, generation: number) {
    contentRefreshAbort?.abort();
    const controller = new AbortController();
    contentRefreshAbort = controller;
    try {
      const row = await api.nodeContent(guideId, nodeId, controller.signal);
      if (controller.signal.aborted || generation !== contentGeneration || !matchesNode(guideId, nodeId)) return;
      setContent(row);
      setContentForNode(nodeId);
    } catch {
      // Keep the last successfully read content during a background refresh.
    }
  }

  // Completion invalidates guide progress; returning to the tab may also refresh
  // externally edited content. Neither action refetches unchanged guide metadata.
  async function revalidateStudy(guideId: string, scope: "progress" | "focus") {
    const pending: Promise<void>[] = [refreshGuideTree(guideId)];
    if (scope === "focus" && !contentLoading() && !contentError()) {
      pending.push(refreshVisibleContent(guideId, params.nodeId, contentGeneration));
    }
    await Promise.all(pending);
  }

  createEffect(
    () => [auth.status(), params.guideId, retry()] as const,
    ([authStatus, guideId]) => {
      workspaceAbort?.abort();
      contentAbort?.abort();
      resumeAbort?.abort();
      refreshAbort?.abort();
      contentRefreshAbort?.abort();
      workspaceGeneration++;
      setCompletePending(false);
      setError(undefined);
      if (authStatus !== "authenticated" || !guideId) {
        setGuide(undefined);
        setTree(undefined);
        setContent(undefined);
        setStatus("idle");
        return;
      }
      const controller = new AbortController();
      workspaceAbort = controller;
      setGuide(undefined);
      setTree(undefined);
      setContent(undefined);
      setContentForNode(undefined);
      setStatus("loading");
      setError(undefined);
      const generation = workspaceGeneration;
      void loadGuide(guideId, controller.signal, generation);
      return () => controller.abort();
    },
  );

  createEffect(
    () => [auth.status(), params.guideId, params.nodeId] as const,
    ([authStatus, guideId, nodeId]) => {
      contentAbort?.abort();
      contentRefreshAbort?.abort();
      resumeAbort?.abort();
      contentGeneration++;
      setContent(undefined);
      setContentForNode(undefined);
      setContentError(undefined);
      setResumeWarning(undefined);
      setNotesUnsafe(false);
      setContentLoading(true);
      if (authStatus !== "authenticated" || !guideId || !nodeId) return;
      const controller = new AbortController();
      contentAbort = controller;
      const generation = contentGeneration;
      void loadNodeContent(guideId, nodeId, controller.signal, generation);
      return () => controller.abort();
    },
  );

  // Record the new reading position once both node content and the guide tree are available.
  let resumeVisit = -1;
  createEffect(
    () => [auth.status(), params.guideId, params.nodeId, contentForNode(), tree()?.structureRevision, Boolean(node())] as const,
    ([authStatus, guideId, nodeId, loadedNodeId, revision, nodeExists]) => {
      if (authStatus !== "authenticated" || !guideId || !nodeId || loadedNodeId !== nodeId || !revision || !nodeExists) return;
      if (resumeVisit === contentGeneration) return;
      resumeVisit = contentGeneration;
      const controller = contentAbort;
      if (controller) void recordResume(guideId, nodeId, revision, controller.signal, contentGeneration);
    },
  );

  // Focus refresh reads progress without remounting the outline or replacing step content.
  createEffect(
    () => [auth.status(), status()] as const,
    ([authStatus, loadStatus]) => {
      if (authStatus !== "authenticated" || loadStatus !== "ready") return;
      const onFocus = () => {
        if (focusRefreshTimer) clearTimeout(focusRefreshTimer);
        focusRefreshTimer = setTimeout(() => {
          if (completePending() || notesUnsafe()) return;
          void revalidateStudy(params.guideId, "focus");
        }, 300);
      };
      window.addEventListener("focus", onFocus);
      return () => {
        window.removeEventListener("focus", onFocus);
        if (focusRefreshTimer) clearTimeout(focusRefreshTimer);
      };
    },
  );

  onCleanup(() => {
    workspaceAbort?.abort();
    contentAbort?.abort();
    resumeAbort?.abort();
    refreshAbort?.abort();
    contentRefreshAbort?.abort();
    if (focusRefreshTimer) clearTimeout(focusRefreshTimer);
  });

  useBeforeLeave((event) => {
    if (!notesUnsafe()) return;
    event.preventDefault();
    if (window.confirm("Leave this step with unsaved notes or a pending notes save?")) event.retry(true);
  });

  async function toggleComplete() {
    const guideId = params.guideId;
    const nodeId = params.nodeId;
    const current = node();
    if (!current || completePending()) return;
    setCompletePending(true);
    setError(undefined);
    try {
      await api.setNodeCompletion(guideId, nodeId, { complete: !current.completed, operationId: crypto.randomUUID() });
      if (!matchesGuide(guideId)) return;
      await revalidateStudy(guideId, "progress");
    } catch (cause: unknown) {
      if (matchesNode(guideId, nodeId))
        setError(cause instanceof Error ? cause.message : "Could not update completion.");
    } finally {
      if (matchesGuide(guideId)) setCompletePending(false);
    }
  }

  return (
    <LearningFeatureGate>
      <Show when={node()?.title}>{(title) => <Title>{title()}</Title>}</Show>
      <Meta name="robots" content="noindex" />
      <Switch>
        <Match when={status() === "loading" || status() === "idle"}>
          <AppPageContainer layout="reading"><LoadingPlaceholder variant="block" /></AppPageContainer>
        </Match>
        <Match when={status() === "error"}>
          <AppPageContainer layout="reading"><div class="space-y-3"><FormAlert variant="error">{error()}</FormAlert><Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button></div></AppPageContainer>
        </Match>
        <Match when={status() === "ready" && Boolean(guide()) && Boolean(tree())}>
          <Show when={Boolean(node())} fallback={
            <AppPageContainer layout="reading"><FormAlert variant="error">This step no longer exists in the guide.</FormAlert></AppPageContainer>
          }>
            <StudyShell
              client={auth.productClient}
              onNotesDirtyChange={setNotesUnsafe}
              guideId={guide()!.id}
              guideTitle={guide()!.title}
              node={node()!}
              nodes={tree()!.nodes}
              blocks={visibleContent()?.blocks ?? []}
              contentRevision={visibleContent()?.contentRevision ?? node()!.contentRevision}
              progress={tree()!.progress}
              contentLoading={contentLoading()}
              contentError={contentError()}
              onRetryContent={() => {
                const guideId = params.guideId;
                const nodeId = params.nodeId;
                contentAbort?.abort();
                contentGeneration++;
                setContentLoading(true);
                setContentError(undefined);
                const controller = new AbortController();
                contentAbort = controller;
                void loadNodeContent(guideId, nodeId, controller.signal, contentGeneration);
              }}
              completePending={completePending()}
              onToggleComplete={() => void toggleComplete()}
              error={error()}
              resumeWarning={resumeWarning()}
            />
          </Show>
        </Match>
      </Switch>
    </LearningFeatureGate>
  );
}
