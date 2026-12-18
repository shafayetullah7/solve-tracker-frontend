import { IconChevronDown, IconDownload, IconEdit } from "../../../../icons";
import { Meta, Title } from "@solidjs/meta";
import { useNavigate, useParams } from "@solidjs/router";
import { createEffect, createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import { LearningPageHeader } from "../../../../components/learning/LearningPageHeader";
import { AppPageContainer } from "../../../../components/app/AppPageContainer";
import { GuideOutline } from "../../../../components/learning/outline/GuideOutline";
import { GuideSectionProgress } from "../../../../components/learning/outline/GuideSectionProgress";
import { GuideVisibilityPanel } from "../../../../components/learning/guides/GuideVisibilityPanel";
import { GuideManageMenu } from "../../../../components/learning/guides/GuideManageMenu";
import { libraryTabHref } from "../../../../lib/learning/library-query";
import { LearningFeatureGate } from "../../../../components/learning/LearningFeatureGate";
import { Button } from "../../../../components/ui/Button";
import { ConfirmDialog } from "../../../../components/ui/ConfirmDialog";
import { FormAlert } from "../../../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../../../components/ui/LoadingPlaceholder";
import { ProgressBar } from "../../../../components/ui/ProgressBar";
import { useAuth } from "../../../../lib/auth/context";
import {
  createLearningGuidesApi,
  type GuideResponse,
  type EnrollmentResponse,
  type TreeResponse,
} from "../../../../lib/api/modules/learning-guides.api";
import { completionMode } from "../../../../lib/learning/completion-modes";
import { chooseGuideNextStep } from "../../../../lib/learning/guide-next-step";
import {
  learningGuidePath,
  learningLibraryPath,
  learningEditPath,
  learningStructurePath,
  learningStudyPath,
  learningAssessmentLibraryPath,
} from "../../../../lib/learning/paths";
import { createLearningPortabilityApi } from "../../../../lib/api/modules/learning-portability.api";
import { downloadTextFile, fileSafeName } from "../../../../lib/learning/download-file";
import { GUIDE_EXPORT_SCOPE_HINT } from "../../../../lib/learning/learning-product-copy";

type LoadStatus = "idle" | "loading" | "ready" | "error";

export default function LearningGuideOverviewPage() {
  const params = useParams<{ guideId: string }>();
  const auth = useAuth();
  const navigate = useNavigate();
  const api = createLearningGuidesApi(auth.productClient);
  const portability = createLearningPortabilityApi(auth.productClient);

  const [status, setStatus] = createSignal<LoadStatus>("idle");
  const [guide, setGuide] = createSignal<GuideResponse | undefined>();
  // Kept apart from the keyed guide row so publishing does not remount the page.
  const [publishedAt, setPublishedAt] = createSignal<string | null>(null);
  const [tree, setTree] = createSignal<TreeResponse | undefined>();
  const [error, setError] = createSignal<string | undefined>();
  const [enrollment, setEnrollment] = createSignal<EnrollmentResponse | undefined>();
  const [exportPending, setExportPending] = createSignal<"json" | "markdown">();
  const [copyPending, setCopyPending] = createSignal(false);
  const [copyOpen, setCopyOpen] = createSignal(false);
  let copyOperation: { guideId: string; id: string } | undefined;
  let alive = true;
  onCleanup(() => { alive = false; });
  const [retryVersion, setRetryVersion] = createSignal(0);
  const [addTitle, setAddTitle] = createSignal("");
  const [addPending, setAddPending] = createSignal(false);

  async function loadGuide(signal: AbortSignal) {
    const id = params.guideId;
    const [guideRow, treeRow, enrollmentRow] = await Promise.all([
      api.get(id, signal),
      api.tree(id, signal),
      api.enrollment(id, signal).catch(() => undefined),
    ]);
    if (signal.aborted || id !== params.guideId) return;
    setEnrollment(enrollmentRow);
    setPublishedAt(guideRow.publishedAt);
    setGuide(guideRow);
    setTree(treeRow);
    setStatus("ready");
  }

  createEffect(
    () => [auth.status(), params.guideId, retryVersion()] as const,
    ([status, guideId]) => {
      if (status !== "authenticated" || !guideId) return;
      const controller = new AbortController();
      setStatus("loading");
      setError(undefined);
      void loadGuide(controller.signal).catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        setError(cause instanceof Error ? cause.message : "Could not load guide.");
        setStatus("error");
      });
      return () => controller.abort();
    },
  );

  async function addRootStep() {
    const currentTree = tree();
    const currentGuide = guide();
    if (!currentTree || !currentGuide || addPending()) return;
    const title = addTitle().trim();
    if (!title) return;
    setAddPending(true);
    setError(undefined);
    try {
      await api.createNode(currentGuide.id, {
        title,
        parentId: null,
        beforeNodeId: null,
        required: true,
        completionMode: completionMode.Structural,
        expectedStructureRevision: currentTree.structureRevision,
        operationId: crypto.randomUUID(),
      });
      if (params.guideId !== currentGuide.id) return;
      setAddTitle("");
      setRetryVersion((value) => value + 1);
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Could not add step.");
    } finally {
      setAddPending(false);
    }
  }

  async function setPublished(published: boolean) {
    const id = params.guideId;
    await api.setPublication(id, { published, operationId: crypto.randomUUID() });
    const updated = await api.get(id);
    if (alive && params.guideId === id) setPublishedAt(updated.publishedAt);
  }

  const nextSelection = () => chooseGuideNextStep(tree()?.nodes ?? [], enrollment()?.resumeNodeId);
  const nextStep = () => nextSelection().node;

  async function downloadExport(format: "json" | "markdown") {
    const id = params.guideId;
    if (!id || exportPending() || copyPending()) return;
    setExportPending(format);
    setError(undefined);
    try {
      const body = await portability.exportGuide(id, format);
      if (!alive || params.guideId !== id) return;
      downloadTextFile(
        format === "json" ? JSON.stringify(body, null, 2) : String(body),
        fileSafeName(guide()?.title ?? "guide", "guide") + (format === "json" ? ".json" : ".md"),
        format === "json" ? "application/json" : "text/markdown",
      );
    } catch (cause: unknown) {
      setError(cause instanceof Error ? cause.message : "Could not export guide.");
    } finally {
      setExportPending(undefined);
    }
  }

  async function duplicateGuide() {
    const id = params.guideId;
    if (!id || copyPending() || exportPending()) return;
    if (copyOperation?.guideId !== id) copyOperation = { guideId: id, id: crypto.randomUUID() };
    setCopyPending(true);
    setError(undefined);
    try {
      const receipt = await portability.copyGuide(id, { operationId: copyOperation.id });
      if (!alive || params.guideId !== id) return;
      copyOperation = undefined;
      setCopyOpen(false);
      navigate(learningGuidePath(receipt.resourceId));
    } catch (cause) {
      if (!alive || params.guideId !== id) return;
      setCopyOpen(false);
      setError((cause instanceof Error ? cause.message : "Could not duplicate guide.") + " Check your library before retrying if the result is uncertain.");
    } finally {
      if (alive) setCopyPending(false);
    }
  }

  return (
    <LearningFeatureGate>
      <Show when={guide()?.title}>
        {(title) => <Title>{title()}</Title>}
      </Show>
      <Meta name="robots" content="noindex" />
      <AppPageContainer layout="wide">
        <Show when={status() !== "ready"}>
          <LearningPageHeader class="mb-8" title="Study guide" eyebrow="Private learning"
            backHref={learningLibraryPath()} backLabel="All guides" />
        </Show>
        <Switch>
          <Match when={status() === "loading" || status() === "idle"}>
            <LoadingPlaceholder variant="block" />
          </Match>
          <Match when={status() === "error"}>
            <div class="space-y-3"><FormAlert variant="error">{error()}</FormAlert><Button variant="secondary" onClick={() => setRetryVersion((value) => value + 1)}>Try again</Button></div>
          </Match>
          <Match when={status() === "ready" && guide() && tree()}>
            <Show when={guide()} keyed>
              {(row) => (
                <Show when={tree()} keyed>
                  {(nodes) => (
                    <div class="space-y-7">
                      <LearningPageHeader
                        eyebrow={`Study guide · ${publishedAt() ? "Public" : "Private"}${row.archivedAt ? " · Archived" : ""}`}
                        title={row.title}
                        backHref={learningLibraryPath()}
                        backLabel="All guides"
                        metadata={row.description && <p class="max-w-prose whitespace-pre-wrap wrap-anywhere text-muted">{row.description}</p>}
                      >
                        <div class="flex flex-wrap items-center gap-2">
                          <Show when={nextStep()}>
                            {(step) => (
                              <a class="ui-button" data-variant="primary" href={learningStudyPath(row.id, step().id)}>
                                {nextSelection().reason === "review" ? "Review guide" : nextSelection().reason === "resume" ? "Continue studying" : nextSelection().reason === "optional" ? "Explore guide" : "Study next step"}
                              </a>
                            )}
                          </Show>
                          <a class="ui-button" data-variant={nextStep() ? "secondary" : "primary"} href={nextStep() ? learningEditPath(row.id, nextStep()!.id) : learningStructurePath(row.id)}><IconEdit class="h-4 w-4 shrink-0" />Edit guide</a>
                          <a class="ui-button" data-variant="secondary" href={learningAssessmentLibraryPath(row.id)}>Author assessments</a>
                          <details class="guide-portability-disclosure relative max-w-full">
                            <summary class="ui-button list-none cursor-pointer [&::-webkit-details-marker]:hidden" data-variant="secondary"><IconDownload class="h-4 w-4 shrink-0" />{exportPending() ? "Exporting…" : "Export & copy"}<IconChevronDown class="h-4 w-4 shrink-0" /></summary>
                            <div class="guide-portability-links mt-2 w-64 max-w-full space-y-2 rounded-panel border border-line bg-surface p-3 shadow-panel">
                              <Button class="w-full justify-start" variant="ghost" disabled={Boolean(exportPending()) || copyPending()} onClick={() => void downloadExport("json")}>{exportPending() === "json" ? "Exporting JSON…" : "Export JSON"}</Button>
                              <Button class="w-full justify-start" variant="ghost" disabled={Boolean(exportPending()) || copyPending()} onClick={() => void downloadExport("markdown")}>{exportPending() === "markdown" ? "Exporting Markdown…" : "Export Markdown"}</Button>
                              <Button class="w-full justify-start" variant="ghost" disabled={Boolean(exportPending()) || copyPending()} onClick={() => setCopyOpen(true)}>Duplicate guide</Button>
                              <p class="px-2 text-xs text-muted">{GUIDE_EXPORT_SCOPE_HINT}</p>
                            </div>
                          </details>
                          <GuideManageMenu api={api} guide={row} publishedAt={publishedAt()}
                            onChanged={() => setRetryVersion((value) => value + 1)}
                            onDeleted={() => navigate(libraryTabHref("deleted", {}))}
                            onError={setError} />
                        </div>
                        <Show when={error()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
                      </LearningPageHeader>
                      <div class="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)] xl:items-start">
                        <section aria-labelledby="guide-curriculum-heading" class="min-w-0 rounded-panel border border-line bg-surface p-5 sm:p-6">
                          <div class="mb-4 flex flex-wrap items-baseline justify-between gap-2">
                            <h2 id="guide-curriculum-heading" class="text-xl font-semibold tracking-tight">Curriculum</h2>
                            <span class="text-sm text-muted">{nodes.nodes.length} steps</span>
                          </div>
                          <GuideOutline searchable guideId={row.id} nodes={nodes.nodes} currentNodeId={nextSelection().reason === "resume" ? nextStep()?.id : undefined} />
                          <details class="mt-5 border-t border-line pt-4" open={nodes.nodes.length === 0}>
                            <summary class="cursor-pointer text-sm font-medium text-brand">Add root step</summary>
                            <form class="mt-3 flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); void addRootStep(); }}>
                              <input class="ui-field min-w-0 flex-1" aria-label="Root step title" placeholder="Step title" value={addTitle()} maxlength={200} disabled={addPending()} onInput={(event) => setAddTitle(event.currentTarget.value)} />
                              <Button type="submit" disabled={addPending() || !addTitle().trim()}>{addPending() ? "Adding…" : "Add step"}</Button>
                            </form>
                          </details>
                        </section>
                        <aside class="min-w-0 space-y-4">
                          <GuideVisibilityPanel guideId={row.id} publishedAt={publishedAt()} archived={Boolean(row.archivedAt)}
                            draftCount={nodes.nodes.filter((node) => node.draft).length} onSetPublished={setPublished} />
                          <section aria-labelledby="guide-progress-heading" class="rounded-panel border border-line bg-surface p-5">
                            <h2 id="guide-progress-heading" class="text-base font-semibold">Your progress</h2>
                            <Show when={nodes.progress.percent !== null} fallback={<p class="mt-3 text-sm text-muted">No required steps yet.</p>}>
                              <p class="mt-4 text-4xl font-semibold tracking-tight tabular-nums">{nodes.progress.percent}%</p>
                              <p class="mt-1 text-sm text-muted">{nodes.progress.completedRequired} of {nodes.progress.totalRequired} required steps</p>
                              <ProgressBar class="mt-4" value={nodes.progress.percent ?? 0} label="Guide completion" />
                            </Show>
                          </section>
                          <Show when={nextStep()}>
                            {(step) => (
                              <section class="rounded-panel border border-line bg-surface p-5">
                                <p class="text-xs font-semibold uppercase tracking-widest text-muted">{nextSelection().reason === "review" ? "All required steps complete" : nextSelection().reason === "resume" ? "Resume point" : nextSelection().reason === "optional" ? "Optional curriculum" : "Next required step"}</p>
                                <a class="mt-2 block break-words text-lg font-semibold text-brand hover:underline" href={learningStudyPath(row.id, step().id)}>{step().title} →</a>
                                <Show when={nextSelection().reason === "review"}><p class="mt-2 text-sm text-muted">Your required curriculum is complete. Review any step whenever you like.</p></Show>
                                <Show when={enrollment()?.lastActivityAt}>
                                  <p class="mt-2 text-xs text-muted">Last studied {new Date(enrollment()!.lastActivityAt!).toLocaleDateString()}</p>
                                </Show>
                              </section>
                            )}
                          </Show>
                          <GuideSectionProgress guideId={row.id} nodes={nodes.nodes} />
                        </aside>
                      </div>
                    </div>
                  )}
                </Show>
              )}
            </Show>
          </Match>
        </Switch>
        <ConfirmDialog open={copyOpen()} title="Duplicate this guide?" description="Create a new private guide with supported curriculum content. Progress and attempts are not copied. Guides with linked assessments cannot be duplicated yet because the portable format does not include assessment definitions." confirmLabel="Duplicate guide" pending={copyPending()} pendingLabel="Duplicating…" onCancel={() => setCopyOpen(false)} onConfirm={() => void duplicateGuide()} />
      </AppPageContainer>
    </LearningFeatureGate>
  );
}