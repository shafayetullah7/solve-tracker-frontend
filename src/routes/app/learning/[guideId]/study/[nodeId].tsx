import { Meta, Title } from "@solidjs/meta";
import { useBeforeLeave, useParams } from "@solidjs/router";
import { createEffect, createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import { AppPageContainer } from "../../../../../components/app/AppPageContainer";
import { LearningFeatureGate } from "../../../../../components/learning/LearningFeatureGate";
import { StudyShell } from "../../../../../components/learning/study/StudyShell";
import { FormAlert } from "../../../../../components/ui/FormAlert";
import { Button } from "../../../../../components/ui/Button";
import { LoadingPlaceholder } from "../../../../../components/ui/LoadingPlaceholder";
import { useAuth } from "../../../../../lib/auth/context";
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
  const [error, setError] = createSignal<string>();
  const [resumeWarning, setResumeWarning] = createSignal<string>();
  const [completePending, setCompletePending] = createSignal(false);
  const [notesUnsafe, setNotesUnsafe] = createSignal(false);
  const [retry, setRetry] = createSignal(0);
  const node = () => tree()?.nodes.find((item) => item.id === params.nodeId);
  let loadAbort: AbortController | undefined;
  let resumeAbort: AbortController | undefined;
  let focusRefreshTimer: ReturnType<typeof setTimeout> | undefined;

  function isCurrent(guideId: string, nodeId: string, signal: AbortSignal) {
    return !signal.aborted && params.guideId === guideId && params.nodeId === nodeId;
  }

  async function loadWorkspace(guideId: string, nodeId: string, recordResume: boolean) {
    loadAbort?.abort();
    const controller = new AbortController();
    loadAbort = controller;
    const signal = controller.signal;
    try {
      const [guideRow, treeRow, contentRow] = await Promise.all([
        api.get(guideId, signal),
        api.tree(guideId, signal),
        api.nodeContent(guideId, nodeId, signal),
      ]);
      if (!isCurrent(guideId, nodeId, signal)) return;
      if (!treeRow.nodes.some((item) => item.id === nodeId)) throw new Error("Step was not found in this guide.");
      setGuide(guideRow);
      setTree(treeRow);
      setContent(contentRow);
      setStatus("ready");
      if (recordResume) {
        resumeAbort?.abort();
        const resumeController = new AbortController();
        resumeAbort = resumeController;
        const resumeSignal = resumeController.signal;
        try {
          await api.resume(guideId, { nodeId, expectedStructureRevision: treeRow.structureRevision, operationId: crypto.randomUUID() }, resumeSignal);
          if (isCurrent(guideId, nodeId, resumeSignal)) setResumeWarning(undefined);
        } catch {
          if (isCurrent(guideId, nodeId, resumeSignal)) setResumeWarning("Your reading position could not be saved. You can still study this step.");
        }
      }
    } catch (cause: unknown) {
      if (!isCurrent(guideId, nodeId, signal)) return;
      setError(cause instanceof Error ? cause.message : "Could not open this step.");
      if (status() !== "ready") setStatus("error");
    }
  }

  createEffect(
    () => [auth.status(), params.guideId, params.nodeId, retry()] as const,
    ([authStatus, guideId, nodeId]) => {
      if (authStatus !== "authenticated" || !guideId || !nodeId) return;
      setStatus("loading");
      setError(undefined);
      setResumeWarning(undefined);
      setCompletePending(false);
      void loadWorkspace(guideId, nodeId, true);
      onCleanup(() => {
        loadAbort?.abort();
        resumeAbort?.abort();
        if (focusRefreshTimer) clearTimeout(focusRefreshTimer);
      });
    },
  );

  createEffect(
    () => status(),
    (loadStatus) => {
      if (loadStatus !== "ready") return;
      const onFocus = () => {
        if (focusRefreshTimer) clearTimeout(focusRefreshTimer);
        focusRefreshTimer = setTimeout(() => {
          if (completePending()) return;
          void loadWorkspace(params.guideId, params.nodeId, false);
        }, 300);
      };
      window.addEventListener("focus", onFocus);
      onCleanup(() => {
        window.removeEventListener("focus", onFocus);
        if (focusRefreshTimer) clearTimeout(focusRefreshTimer);
      });
    },
  );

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
      if (params.guideId !== guideId || params.nodeId !== nodeId) return;
      await loadWorkspace(guideId, nodeId, false);
    } catch (cause: unknown) {
      if (params.guideId === guideId && params.nodeId === nodeId) setError(cause instanceof Error ? cause.message : "Could not update completion.");
    } finally {
      if (params.guideId === guideId && params.nodeId === nodeId) setCompletePending(false);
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
        <Match when={status() === "ready" && guide() && tree() && node()}>
          <StudyShell
            client={auth.productClient}
            onNotesDirtyChange={setNotesUnsafe}
            guideId={guide()!.id}
            guideTitle={guide()!.title}
            node={node()!}
            nodes={tree()!.nodes}
            blocks={content()?.blocks ?? []}
            contentRevision={content()?.contentRevision ?? node()!.contentRevision}
            progress={tree()!.progress}
            contentLoading={false}
            completePending={completePending()}
            onToggleComplete={() => void toggleComplete()}
            error={error()}
            resumeWarning={resumeWarning()}
          />
        </Match>
      </Switch>
    </LearningFeatureGate>
  );
}
