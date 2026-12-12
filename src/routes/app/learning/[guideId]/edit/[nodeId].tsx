import { Meta, Title } from "@solidjs/meta";
import { useNavigate, useParams } from "@solidjs/router";
import { createEffect, createSignal, Match, onCleanup, Show, Switch, untrack } from "solid-js";
import { FocusedLearningState } from "../../../../../components/learning/FocusedLearningState";
import { LearningFeatureGate } from "../../../../../components/learning/LearningFeatureGate";
import { isHiddenFromReaders } from "../../../../../lib/learning/draft-visibility";
import { NodeContentEditor } from "../../../../../components/learning/editor/NodeContentEditor";
import { StepJsonTransfer } from "../../../../../components/learning/editor/StepJsonTransfer";
import { GuideOutline } from "../../../../../components/learning/outline/GuideOutline";
import { createCompactWidth, WorkspaceDrawer } from "../../../../../components/learning/WorkspaceDrawer";
import { IconClose } from "../../../../../icons";
import { GuideStructureWorkspace, type StructureApi } from "../../../../../components/learning/structure/GuideStructureWorkspace";
import { FormAlert } from "../../../../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../../../../components/ui/LoadingPlaceholder";
import { Button } from "../../../../../components/ui/Button";
import { useAuth } from "../../../../../lib/auth/context";
import { ApiError } from "../../../../../lib/api/errors";
import { createMediaApi } from "../../../../../lib/api/modules/media.api";
import { createLearningPortabilityApi } from "../../../../../lib/api/modules/learning-portability.api";
import { describeManualBlocks } from "../../../../../lib/learning/step-json";
import {
  createLearningGuidesApi,
  type GuideResponse,
  type NodeContentResponse,
  type TreeResponse,
} from "../../../../../lib/api/modules/learning-guides.api";
import { verifiesSavedContent } from "../../../../../lib/learning/content-save-verification";
import { planContentSaveAttempt, type PendingContentSave } from "../../../../../lib/learning/content-save-attempt";
import { learningEditPath, learningGuidePath, learningStructurePath } from "../../../../../lib/learning/paths";
import { reconcileStudyTree } from "../../../../../lib/learning/reconcile-study-tree";

type LoadStatus = "idle" | "loading" | "ready" | "error";

export default function LearningNodeEditPage() {
  const params = useParams<{ guideId: string; nodeId: string }>();
  const auth = useAuth();
  const navigate = useNavigate();
  const api = createLearningGuidesApi(auth.productClient);
  const mediaApi = createMediaApi({ client: auth.productClient });
  const portability = createLearningPortabilityApi(auth.productClient);

  const [status, setStatus] = createSignal<LoadStatus>("idle");
  const [guide, setGuide] = createSignal<GuideResponse>();
  const [tree, setTree] = createSignal<TreeResponse>();
  const [content, setContent] = createSignal<NodeContentResponse>();
  const [contentNodeId, setContentNodeId] = createSignal<string>();
  const [contentLoading, setContentLoading] = createSignal(true);
  const [contentError, setContentError] = createSignal<string>();
  const [recoverable, setRecoverable] = createSignal<{ id: string; title: string }[]>([]);
  const [error, setError] = createSignal<string>();
  const [structureError, setStructureError] = createSignal<string>();
  const [savePending, setSavePending] = createSignal(false);
  const [structurePending, setStructurePending] = createSignal(false);
  const [dirty, setDirty] = createSignal(false);
  const [saveState, setSaveState] = createSignal<"idle" | "saving" | "saved" | "error">("idle");
  const [retry, setRetry] = createSignal(0);
  const [editorSession, setEditorSession] = createSignal(0);
  const [recoveryPending, setRecoveryPending] = createSignal(false);
  const [recoveryError, setRecoveryError] = createSignal<string>();
  const [importPending, setImportPending] = createSignal(false);
  const [notice, setNotice] = createSignal<string>();
  const [outlineOpen, setOutlineOpen] = createSignal(true);
  const [inspectorOpen, setInspectorOpen] = createSignal(false);
  const [mobileOutlineOpen, setMobileOutlineOpen] = createSignal(false);
  createEffect(() => params.nodeId, () => { setMobileOutlineOpen(false); });
  // Below the 64rem outline column (workspace.css), the outline and step
  // settings open as right-side panels instead of stacking above the editor.
  const compact = createCompactWidth(1024);
  createEffect(() => compact(), (narrow) => { if (!narrow) setMobileOutlineOpen(false); });
  const focusLater = (id: string) => queueMicrotask(() => document.getElementById(id)?.focus({ preventScroll: true }));
  const closeOutline = () => { setMobileOutlineOpen(false); focusLater("author-outline-toggle"); };
  const closeInspector = () => { setInspectorOpen(false); focusLater("author-inspector-toggle"); };
  const node = () => tree()?.nodes.find((item) => item.id === params.nodeId);
  let generation = 0;
  let workspaceGeneration = 0;
  let workspaceAbort: AbortController | undefined;
  let contentAbort: AbortController | undefined;
  const matchesGuide = (g: string) => untrack(() => params.guideId === g);
  const selectedContent = () => contentNodeId() === params.nodeId ? content() : undefined;
  let pendingSaveAttempt: PendingContentSave | undefined;

  function current(g: string, n: string, version: number) {
    return generation === version && untrack(() => params.guideId === g && params.nodeId === n);
  }


  // The guide and curriculum are stable for the entire authoring session.
  createEffect(
    () => [auth.status(), params.guideId, retry()] as const,
    ([authStatus, guideId]) => {
      workspaceAbort?.abort();
      contentAbort?.abort();
      workspaceGeneration++;
      if (authStatus !== "authenticated" || !guideId) {
        setGuide(undefined);
        setTree(undefined);
        setContent(undefined);
        setStatus("idle");
        return;
      }
      const controller = new AbortController();
      const version = workspaceGeneration;
      workspaceAbort = controller;
      setGuide(undefined);
      setTree(undefined);
      setRecoverable([]);
      setStatus("loading");
      setError(undefined);
      setStructureError(undefined);
      setMobileOutlineOpen(false);
      void Promise.all([
        api.get(guideId, controller.signal),
        api.tree(guideId, controller.signal),
        api.recoverable(guideId, {}, controller.signal).catch(() => undefined),
      ]).then(([guideRow, treeRow, recovery]) => {
        if (controller.signal.aborted || workspaceGeneration !== version || !matchesGuide(guideId)) return;
        setGuide(guideRow);
        setTree(treeRow);
        setRecoverable(recovery?.items.map(({ id, title }) => ({ id, title })) ?? []);
        setStatus("ready");
      }).catch((cause: unknown) => {
        if (controller.signal.aborted || workspaceGeneration !== version || !matchesGuide(guideId)) return;
        setError(cause instanceof Error ? cause.message : "Could not open editor.");
        setStatus("error");
      });
      return () => controller.abort();
    },
  );

  // Changing a node replaces only the document editor; the outline remains mounted.
  createEffect(
    () => [auth.status(), params.guideId, params.nodeId] as const,
    ([authStatus, guideId, nodeId]) => {
      contentAbort?.abort();
      const version = ++generation;
      pendingSaveAttempt = undefined;
      setContent(undefined);
      setContentNodeId(undefined);
      setContentLoading(true);
      setContentError(undefined);
      setRecoveryError(undefined);
      setRecoveryPending(false);
      setImportPending(false);
      setNotice(undefined);
      setDirty(false);
      setSavePending(false);
      setStructurePending(false);
      setSaveState("idle");
      setError(undefined);
      setStructureError(undefined);
      if (authStatus !== "authenticated" || !guideId || !nodeId) return;
      const controller = new AbortController();
      contentAbort = controller;
      void api.nodeContent(guideId, nodeId, controller.signal).then((row) => {
        if (controller.signal.aborted || !current(guideId, nodeId, version)) return;
        setContent(row);
        setContentNodeId(nodeId);
        setContentLoading(false);
      }).catch((cause: unknown) => {
        if (controller.signal.aborted || !current(guideId, nodeId, version)) return;
        setContentError(cause instanceof Error ? cause.message : "Could not load step content.");
        setContentLoading(false);
      });
      return () => controller.abort();
    },
  );

  onCleanup(() => { workspaceAbort?.abort(); contentAbort?.abort(); });

  function retrySelectedContent() {
    const guideId = params.guideId;
    const nodeId = params.nodeId;
    if (!guideId || !nodeId) return;
    contentAbort?.abort();
    const version = ++generation;
    const controller = new AbortController();
    contentAbort = controller;
    setContentLoading(true);
    setContentError(undefined);
    void api.nodeContent(guideId, nodeId, controller.signal).then((row) => {
      if (controller.signal.aborted || !current(guideId, nodeId, version)) return;
      setContent(row);
      setContentNodeId(nodeId);
      setContentLoading(false);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted || !current(guideId, nodeId, version)) return;
      setContentError(cause instanceof Error ? cause.message : "Could not load step content.");
      setContentLoading(false);
    });
  }

  async function persistContent(
    blocks: Parameters<typeof api.replaceNodeContent>[2]["blocks"],
    expectedContentRevision: string,
  ): Promise<boolean> {
    const g = params.guideId;
    const n = params.nodeId;
    const version = generation;
    if (savePending() || structurePending()) return false;
    const attempt = planContentSaveAttempt(
      pendingSaveAttempt, g, n, expectedContentRevision, blocks, () => crypto.randomUUID(),
    );
    pendingSaveAttempt = attempt;
    setSavePending(true);
    setSaveState("saving");
    setRecoveryError(undefined);
    setError(undefined);

    const acceptVerifiedSave = (updated: NodeContentResponse) => {
      if (!current(g, n, version) || !verifiesSavedContent(blocks, updated.blocks)) return false;
      // Only a read-back matching this submitted draft counts as a saved revision.
      if (pendingSaveAttempt?.operationId === attempt.operationId) pendingSaveAttempt = undefined;
      setContent(updated);
      setContentNodeId(n);
      setSaveState("saved");
      return true;
    };

    try {
      await api.replaceNodeContent(g, n, {
        blocks,
        expectedContentRevision,
        operationId: attempt.operationId,
      });
      const updated = await api.nodeContent(g, n);
      if (acceptVerifiedSave(updated)) return true;
      throw new Error("Saved content could not be verified against the latest server revision.");
    } catch (cause: unknown) {
      if (!current(g, n, version)) return false;

      // A connection failure may happen after PostgreSQL committed a save.
      // Read back before retrying, so we do not silently claim a conflict or
      // resubmit the same content under a different operationId.
      const retryableOrConflict =
        !(cause instanceof ApiError) ||
        cause.status === 409 ||
        (cause.kind === "http" && cause.status !== undefined && cause.status >= 500) ||
        cause.kind === "network" ||
        cause.kind === "timeout" ||
        cause.kind === "contract";
      if (retryableOrConflict) {
        try {
          const latest = await api.nodeContent(g, n);
          if (!current(g, n, version)) return false;
          if (acceptVerifiedSave(latest)) return true;
        } catch {
          // Preserve the draft and operation ID if verification is unavailable.
        }
      }

      if (!current(g, n, version)) return false;
      setSaveState("error");
      setError(cause instanceof ApiError && cause.status === 409
        ? "This step changed elsewhere. Your draft is still here. Copy your changes before reloading the latest revision."
        : retryableOrConflict
          ? "Save could not be confirmed. Your draft is retained. Use Save now to retry the same operation."
          : cause instanceof Error ? cause.message : "Could not save content.");
      return false;
    } finally {
      if (current(g, n, version)) setSavePending(false);
    }
  }

  async function discardDraftAndReload() {
    if (savePending() || structurePending() || recoveryPending()) return;
    if (!window.confirm("Discard your unsaved draft and load the latest content from the server? Copy any changes you want to keep first. This cannot be undone.")) return;
    const g = params.guideId;
    const n = params.nodeId;
    const version = generation;
    setRecoveryPending(true);
    setRecoveryError(undefined);
    try {
      const latest = await api.nodeContent(g, n);
      if (!current(g, n, version)) return;
      pendingSaveAttempt = undefined;
      setContent(latest);
      setContentNodeId(n);
      setEditorSession((value) => value + 1);
      setDirty(false);
      setError(undefined);
      setSaveState("idle");
    } catch (cause: unknown) {
      if (current(g, n, version)) setRecoveryError(
        cause instanceof Error ? cause.message : "Could not reload the server's content. Your draft is still here.",
      );
    } finally {
      if (current(g, n, version)) setRecoveryPending(false);
    }
  }

  /** Replaces the step's saved content from JSON, then reopens the editor on it. */
  async function importStepJson(document: unknown, operationId: string) {
    const g = params.guideId;
    const n = params.nodeId;
    const version = generation;
    const saved = selectedContent();
    if (!saved || savePending() || structurePending() || importPending())
      throw new Error("Wait for the current save to finish, then try again.");
    setImportPending(true);
    setNotice(undefined);
    try {
      const result = await portability.importStep(g, n, {
        document, operationId, expectedContentRevision: saved.contentRevision,
      });
      const latest = await api.nodeContent(g, n);
      if (current(g, n, version)) {
        pendingSaveAttempt = undefined;
        setContent(latest);
        setContentNodeId(n);
        setEditorSession((value) => value + 1);
        setDirty(false);
        setError(undefined);
        setSaveState("idle");
        const skipped = describeManualBlocks(result.skippedBlocks);
        setNotice(`Imported ${result.importedBlocks} ${result.importedBlocks === 1 ? "block" : "blocks"}.${skipped ? ` Skipped ${skipped}; add quizzes and images manually.` : ""}`);
      }
      return result;
    } finally {
      if (current(g, n, version)) setImportPending(false);
    }
  }

  async function reloadStructure() {
    const g = params.guideId;
    const n = params.nodeId;
    const version = generation;
    const [latest, recovery] = await Promise.all([api.tree(g), api.recoverable(g, {}).catch(() => undefined)]);
    if (!current(g, n, version)) return;
    setTree((previous) => reconcileStudyTree(previous, latest));
    if (recovery) setRecoverable(recovery.items.map(({ id, title }) => ({ id, title })));
    if (!latest.nodes.some((item) => item.id === n)) navigate(learningStructurePath(g), { replace: true });
  }

  function structureApi(): StructureApi {
    const g = params.guideId;
    const n = params.nodeId;
    const version = generation;
    async function mutation(task: () => Promise<unknown>) {
      if (dirty() || savePending() || structurePending()) throw new Error("Save content changes before editing structure.");
      setStructurePending(true);
      try {
        return await task();
      } finally {
        if (current(g, n, version)) setStructurePending(false);
      }
    }
    return {
      moveNode: (id, input) => mutation(() => api.moveNode(g, id, input)),
      patchNode: (id, input) => mutation(() => api.patchNode(g, id, input)),
      createNode: (input) => mutation(() => api.createNode(g, input)),
      deleteNode: (id, revision) => mutation(() => api.deleteNode(g, id, { expectedStructureRevision: revision, operationId: crypto.randomUUID() })),
      restoreNode: (id, input) => mutation(() => api.restoreNode(g, id, input)),
    };
  }

  const panelHeading = (title: string, onClose: () => void) => (
    <div class="mb-3 flex items-center justify-between gap-2">
      <h2 class="font-semibold">{title}</h2>
      <Show when={compact()}>
        <button type="button" class="workspace-icon-button workspace-side-panel-close" aria-label={`Close ${title.toLowerCase()}`} onClick={onClose}><IconClose class="h-5 w-5" /></button>
      </Show>
    </div>
  );
  const outlineBody = () => (
    <div class="author-outline-scroll">
      {panelHeading("Curriculum", closeOutline)}
      <Show when={compact()}>
        <a class="ui-button mb-3 w-full" data-variant="secondary" href={learningStructurePath(params.guideId, params.nodeId)}>Manage all steps</a>
      </Show>
      <GuideOutline searchable guideId={params.guideId} nodes={tree()!.nodes} currentNodeId={params.nodeId} onSelect={(id) => { if (!structurePending() && id !== params.nodeId) navigate(learningEditPath(params.guideId, id)); }} />
    </div>
  );
  const inspectorBody = () => (
    <div class="author-inspector-scroll">
      {panelHeading("Step settings", closeInspector)}
      <Show when={dirty()}><p class="mb-3 text-xs text-muted">Save your content edits before changing the curriculum.</p></Show>
      <GuideStructureWorkspace embedded guideId={params.guideId} guideTitle={guide()!.title} tree={tree()!} selectedId={params.nodeId} onSelect={() => {}} recoverable={recoverable()} pending={structurePending()} disabled={dirty() || savePending()} error={structureError()} onClearError={() => setStructureError(undefined)} onError={setStructureError} onReload={reloadStructure} api={structureApi()} />
    </div>
  );

  return (
    <LearningFeatureGate>
      <Show when={node()?.title}>{(title) => <Title>Edit {title()}</Title>}</Show>
      <Meta name="robots" content="noindex" />
      <Switch>
        <Match when={status() === "loading" || status() === "idle"}><FocusedLearningState mode="author" guideId={params.guideId} /></Match>
        <Match when={status() === "error"}><FocusedLearningState mode="author" guideId={params.guideId} error={error() ?? "Try opening the guide again."} onRetry={() => setRetry((v) => v + 1)} /></Match>
        <Match when={status() === "ready" && Boolean(guide()) && Boolean(tree())}>
          <div class="author-workspace" data-outline={outlineOpen() ? "expanded" : "collapsed"} data-mobile-outline={mobileOutlineOpen() ? "expanded" : "collapsed"} data-inspector={inspectorOpen() ? "expanded" : "collapsed"}>
            <header class="author-context">
              <a class="learning-context-title min-w-0 break-words font-semibold hover:text-brand" href={learningGuidePath(params.guideId)}>{guide()!.title}</a>
              <div class="learning-context-actions flex min-w-0 flex-wrap items-center gap-2">
                <button type="button" class="ui-button author-desktop-outline-toggle" data-variant="ghost" aria-controls="author-outline" aria-expanded={outlineOpen() ? "true" : "false"} onClick={() => setOutlineOpen(!outlineOpen())}>{outlineOpen() ? "Hide outline" : "Show outline"}</button>
                <button type="button" id="author-outline-toggle" class="ui-button author-mobile-outline-toggle" data-variant="secondary" aria-controls="author-outline" aria-expanded={mobileOutlineOpen() ? "true" : "false"} onClick={() => { setMobileOutlineOpen(!mobileOutlineOpen()); setInspectorOpen(false); }}>Curriculum</button>
                <button type="button" id="author-inspector-toggle" class="ui-button" data-variant="secondary" aria-controls="author-inspector" aria-expanded={inspectorOpen() ? "true" : "false"} onClick={() => { setInspectorOpen(!inspectorOpen()); setMobileOutlineOpen(false); }}>Step settings</button>
                <Show when={!compact()}><a class="ui-button" data-variant="ghost" href={learningStructurePath(params.guideId, params.nodeId)}>Manage all steps</a></Show>
              </div>
            </header>
            <Show when={!compact()}>
              <aside id="author-outline" class="author-outline" aria-label="Curriculum">{outlineBody()}</aside>
            </Show>
            <Show when={compact() && mobileOutlineOpen()}>
              <WorkspaceDrawer id="author-outline" label="Curriculum" class="author-outline" returnFocusId="author-outline-toggle" onClose={() => setMobileOutlineOpen(false)}>{outlineBody()}</WorkspaceDrawer>
            </Show>
            <section class="author-editor" aria-label="Content editor">
              <Show when={contentLoading()}>
                <div class="author-document"><LoadingPlaceholder variant="block" /></div>
              </Show>
              <Show when={contentError()}>
                {(message) => <div class="author-document space-y-3"><FormAlert variant="error">{message()}</FormAlert><Button variant="secondary" onClick={retrySelectedContent}>Retry step content</Button></div>}
              </Show>
              <Show when={notice()}>{(message) => <div class="author-document"><FormAlert variant="success" prominent>{message()}</FormAlert></div>}</Show>
              <Show when={!contentLoading() && !contentError() && selectedContent() && node()}>
                <Show when={params.nodeId + ":" + editorSession()} keyed>
                  {(_id) => <NodeContentEditor guideId={params.guideId} client={auth.productClient} nodeId={params.nodeId} nodeTitle={node()!.title} initialBlocks={selectedContent()!.blocks} contentRevision={selectedContent()!.contentRevision} savePending={savePending()} saveState={saveState()} error={error()} onSave={persistContent} onDirtyChange={setDirty} imageUploadsEnabled uploadImage={mediaApi.uploadImage} disabled={structurePending() || recoveryPending() || importPending()}
                    readerVisibility={guide()?.publishedAt ? (isHiddenFromReaders(tree()?.nodes ?? [], params.nodeId) ? "hidden" : "visible") : undefined}
                    headerActions={<StepJsonTransfer nodeTitle={node()!.title} savedBlocks={selectedContent()!.blocks} dirty={dirty()}
                      disabled={savePending() || structurePending() || recoveryPending() || importPending()}
                      onExport={() => portability.exportStep(params.guideId, params.nodeId)}
                      onImport={importStepJson} />} />}
                </Show>
              </Show>
              <Show when={saveState() === "error"}>
                <div class="author-document flex flex-wrap items-center gap-2">
                  <Button variant="secondary" disabled={recoveryPending() || savePending() || structurePending()}
                    onClick={() => void discardDraftAndReload()}>
                    Reload server version (discard local edits)
                  </Button>
                  <Show when={recoveryError()}>{message => <FormAlert variant="error">{message()}</FormAlert>}</Show>
                </div>
              </Show>
            </section>
            <Show when={!compact()}>
              <aside id="author-inspector" class="author-inspector" aria-label="Step settings">{inspectorBody()}</aside>
            </Show>
            <Show when={compact() && inspectorOpen()}>
              <WorkspaceDrawer id="author-inspector" label="Step settings" class="author-inspector" returnFocusId="author-inspector-toggle" onClose={() => setInspectorOpen(false)}>{inspectorBody()}</WorkspaceDrawer>
            </Show>
          </div>
        </Match>
      </Switch>
    </LearningFeatureGate>
  );
}
