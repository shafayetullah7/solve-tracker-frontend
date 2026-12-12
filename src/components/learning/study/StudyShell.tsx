import { createEffect, createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { Portal } from "@solidjs/web";
import { IconCheck, IconChevronRight, IconClose, IconEdit, IconPanelLeft } from "../../../icons";
import type { ApiClient } from "../../../lib/api/client";
import { PrivateNodeNotes } from "./PrivateNodeNotes";
import type { ContentBlock, NodeResponse, TreeResponse } from "../../../lib/api/modules/learning-guides.api";
import { learningEditPath, learningGuidePath, learningStructurePath, learningStudyPath } from "../../../lib/learning/paths";
import { completionMode } from "../../../lib/learning/completion-modes";
import { hasOpenProblems } from "../../../lib/learning/problem-resolution";
import { ancestors, studyNeighbors } from "../../../lib/learning/tree-nav";
import { sectionProgress } from "../../../lib/learning/outline-progress";
import { chooseGuideNextStep } from "../../../lib/learning/guide-next-step";
import { BlockList } from "../blocks/BlockViews";
import { GuideOutline } from "../outline/GuideOutline";
import { Button } from "../../ui/Button";
import { ProgressBar } from "../../ui/ProgressBar";
import { LoadingPlaceholder } from "../../ui/LoadingPlaceholder";

export type StudyShellProps = {
  guideId: string;
  client: ApiClient;
  onNotesDirtyChange?: (unsafe: boolean) => void;
  guideTitle: string;
  node: NodeResponse;
  nodes: readonly NodeResponse[];
  blocks: readonly ContentBlock[];
  contentRevision: string;
  progress: TreeResponse["progress"];
  contentLoading: boolean;
  contentError?: string;
  onRetryContent?: () => void;
  completePending: boolean;
  onToggleComplete: () => void;
  error?: string;
  resumeWarning?: string;
};

/** Below this content width the outline becomes a slide-in panel; it matches
 *  the `56.25rem` container query in workspace.css. */
const COMPACT_WIDTH = 900;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function gatedBannerText(node: NodeResponse): string {
  if (node.completed) return "All required activities for this step are complete.";
  if (hasOpenProblems(node)) return "Pass required assessments and solve all linked problems on this step to complete it.";
  return "Pass the required assessments on this step to complete it.";
}

export function StudyShell(props: StudyShellProps) {
  const [outlineOpen, setOutlineOpen] = createSignal(true);
  const [mobileOutlineOpen, setMobileOutlineOpen] = createSignal(false);
  const [compact, setCompact] = createSignal(false);
  let workspaceRef: HTMLDivElement | undefined;
  let drawerRef: HTMLElement | undefined;
  createEffect(() => props.node.id, () => { setMobileOutlineOpen(false); });
  // The content area is a scroll container and a CSS container, so a fixed
  // panel inside it would scroll with the lesson; measure it instead and
  // portal the outline out when it is narrow.
  onSettled(() => {
    if (!workspaceRef || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => {
      const narrow = entry.contentRect.width < COMPACT_WIDTH;
      setCompact(narrow);
      if (!narrow) setMobileOutlineOpen(false);
    });
    observer.observe(workspaceRef);
    return () => observer.disconnect();
  });
  const closeDrawer = () => {
    setMobileOutlineOpen(false);
    queueMicrotask(() => document.getElementById("study-reading")?.focus({ preventScroll: true }));
  };
  // While the panel is open: Escape closes it, Tab stays inside it, and the
  // lesson behind it does not scroll.
  createEffect(() => compact() && mobileOutlineOpen(), (open) => {
    if (!open) return;
    const scroller = workspaceRef?.closest<HTMLElement>(".workspace-main");
    const previousOverflow = scroller?.style.overflowY ?? "";
    if (scroller) scroller.style.overflowY = "hidden";
    queueMicrotask(() => drawerRef?.querySelector<HTMLElement>(".study-drawer-close")?.focus());
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeDrawer(); return; }
      if (event.key !== "Tab" || !drawerRef) return;
      const items = [...drawerRef.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (scroller) scroller.style.overflowY = previousOverflow;
    };
  });
  const neighbors = createMemo(() => studyNeighbors(props.nodes, props.node.id));
  const trail = createMemo(() => ancestors(props.nodes, props.node.id));
  const children = createMemo(() => props.nodes.filter((node) => node.parentId === props.node.id).sort((a, b) => a.position - b.position));
  const position = () => props.nodes.findIndex((node) => node.id === props.node.id) + 1;
  // The server accepts a reader's own completion for every step that isn't
  // gated, and counts each required step, sections included, toward progress.
  const gated = () => props.node.completionMode === completionMode.Gated;
  const markable = () => !gated();
  const progressByNode = createMemo(() => sectionProgress(props.nodes));
  const sectionSummary = createMemo(() => progressByNode().get(props.node.id));
  const nextRequired = createMemo(() => chooseGuideNextStep(props.nodes, null));
  const guidance = () => {
    if (props.node.completed && props.node.completionMode === completionMode.Gated) return gatedBannerText(props.node);
    if (props.node.completed) return "This step is complete. You can revisit it at any time.";
    if (gated()) return gatedBannerText(props.node);
    if (children().length > 0) return "Mark this section complete when you’ve worked through it. Its steps are tracked separately.";
    return "Mark this step complete after you finish the material.";
  };
  // Reader-facing name for what kind of step this is; plain steps need none.
  const kindLabel = () => (gated() ? "Activity required" : children().length > 0 ? "Section" : undefined);

  const curriculum = (drawer: boolean) => (
    <aside ref={(el) => { if (drawer) drawerRef = el; }} id="study-curriculum" class={drawer ? "study-curriculum study-drawer" : "study-curriculum"} aria-label="Curriculum" role={drawer ? "dialog" : undefined} aria-modal={drawer ? "true" : undefined}>
      <div class="study-curriculum-scroll">
      <div class="space-y-3 border-b border-line px-4 py-5">
        <div class="flex items-center justify-between gap-2"><h2 class="font-semibold">Curriculum</h2><button type="button" class="workspace-icon-button study-drawer-close study-mobile-outline-toggle" aria-label="Close curriculum" onClick={closeDrawer}><IconClose class="h-5 w-5" /></button></div>
        <Show when={props.progress.percent !== null} fallback={<p class="text-xs text-muted">No required steps yet</p>}>
          <div class="flex flex-wrap justify-between gap-2 text-xs text-muted">
            <span>{props.progress.completedRequired} of {props.progress.totalRequired} required</span>
            <span class="font-semibold tabular-nums text-ink">{props.progress.percent}%</span>
          </div>
          <ProgressBar value={props.progress.percent ?? 0} label="Guide completion" />
        </Show>
      </div>
      <nav aria-label="Guide steps" class="p-3">
        <GuideOutline searchable guideId={props.guideId} nodes={props.nodes} currentNodeId={props.node.id} progressByNode={progressByNode()} />
      </nav>
      </div>
    </aside>
  );

  return (
    <div ref={(el) => { workspaceRef = el; }} class="study-workspace" data-outline={outlineOpen() ? "expanded" : "collapsed"} data-mobile-outline={mobileOutlineOpen() ? "expanded" : "collapsed"}>
      <header class="study-context">
        <a class="learning-context-title min-w-0 break-words text-sm font-semibold text-ink hover:text-brand" href={learningGuidePath(props.guideId)}>{props.guideTitle}</a>
        <div class="learning-context-actions flex min-w-0 flex-wrap items-center gap-2">
          <button type="button" class="ui-button study-desktop-outline-toggle" data-variant="ghost" aria-expanded={outlineOpen() ? "true" : "false"} aria-controls="study-curriculum" onClick={() => setOutlineOpen(!outlineOpen())}><IconPanelLeft class="h-4 w-4 shrink-0" />{outlineOpen() ? "Hide outline" : "Show outline"}</button>
          <button type="button" class="ui-button study-mobile-outline-toggle" data-variant="secondary" aria-expanded={mobileOutlineOpen() ? "true" : "false"} aria-controls="study-curriculum" onClick={() => setMobileOutlineOpen(!mobileOutlineOpen())}>Curriculum</button>
          <a class="ui-button" data-variant="secondary" href={learningEditPath(props.guideId, props.node.id)}><IconEdit class="h-4 w-4 shrink-0" />Edit content</a>
        </div>
      </header>
      <Show when={!compact()}>{curriculum(false)}</Show>
      <Show when={compact() && mobileOutlineOpen()}>
        <Portal>
          <div class="study-drawer-backdrop" aria-hidden="true" onClick={closeDrawer} />
          {curriculum(true)}
        </Portal>
      </Show>
      <div class="study-reader">
        <article id="study-reading" tabindex="-1" class="study-article">
          <nav aria-label="Breadcrumb" class="text-sm text-muted">
            <ol class="flex flex-wrap items-center gap-x-2 gap-y-1">
              <li><a href={learningGuidePath(props.guideId)} class="hover:text-brand">Overview</a></li>
              <For each={trail()}>{(item) => <><li aria-hidden="true">/</li><li class="min-w-0 break-words"><a href={learningStudyPath(props.guideId, item.id)} class="hover:text-brand">{item.title}</a></li></>}</For>
            </ol>
          </nav>
          <header class="space-y-4 border-b border-line pb-6">
            <div class="flex flex-wrap items-center gap-3 text-xs font-medium text-muted">
              <span class="uppercase tracking-widest">Step {position()} of {props.nodes.length}</span>
              <span class="rounded-full border border-line px-2.5 py-1">{props.node.required ? "Required" : "Optional"}</span>
              <Show when={kindLabel()}>{(label) => <span>{label()}</span>}</Show>
              <span class={props.node.completed ? "rounded-full bg-success-soft px-2.5 py-1 text-success" : "rounded-full bg-surface-muted px-2.5 py-1 text-muted"}>{props.node.completed ? "Completed" : "Not completed"}</span>
            </div>
            <h1 class="study-title">{props.node.title}</h1>
          </header>
          <Show when={props.resumeWarning}><p class="text-sm text-muted" role="status">{props.resumeWarning}</p></Show>
          <section aria-label="Step completion guidance" class="space-y-2 rounded-control border border-line bg-surface-muted px-4 py-3">
            <p class="text-sm text-muted">{guidance()}</p>
            <Show when={children().length > 0 && sectionSummary() && sectionSummary()!.total > 0}>
              <p class="text-xs tabular-nums text-muted">This section: {sectionSummary()!.completed} of {sectionSummary()!.total} required steps completed, including nested steps.</p>
            </Show>
          </section>
          <Show when={props.contentError}>
            {(message) => (
              <div role="alert" class="space-y-2 rounded-control border border-line bg-surface-muted p-4">
                <p class="text-sm text-danger">{message()}</p>
                <Show when={props.onRetryContent}>
                  <Button variant="secondary" onClick={() => props.onRetryContent?.()}>Retry step content</Button>
                </Show>
              </div>
            )}
          </Show>
          <Show when={!props.contentLoading} fallback={<LoadingPlaceholder variant="block" />}>
            <Show when={!props.contentError && (props.blocks.length > 0 || children().length === 0)}>
              <BlockList blocks={props.blocks} guideId={props.guideId} returnNodeId={props.node.id} contentRevision={props.contentRevision} client={props.client} />
            </Show>
            <Show when={children().length > 0}>
              <section aria-labelledby="study-substeps" class="space-y-3">
                <h2 id="study-substeps" class="text-xl font-semibold tracking-tight">In this section</h2>
                <ul class="divide-y divide-line border-y border-line">
                  <For each={children()}>{(child) => <li><a class="flex items-center gap-3 py-3 font-medium hover:text-brand" href={learningStudyPath(props.guideId, child.id)}><span class="min-w-0 flex-1 break-words">{child.title}</span><Show when={child.completed} fallback={<IconChevronRight class="h-4 w-4 shrink-0 text-muted" />}><span class="inline-flex shrink-0 items-center gap-1 text-sm text-success"><IconCheck class="h-4 w-4" />Completed</span></Show></a></li>}</For>
                </ul>
              </section>
            </Show>
          </Show>
          <Show when={props.node.id} keyed>
            {(nodeId) => <PrivateNodeNotes guideId={props.guideId} nodeId={nodeId} client={props.client} onDirtyChange={props.onNotesDirtyChange} />}
          </Show>
          <footer class="space-y-4 border-t border-line pt-6">
            <Show when={props.error}><p class="text-sm text-danger" role="alert">{props.error}</p></Show>
            <Show when={markable()}>
              <div class="study-completion flex flex-wrap items-center justify-between gap-3 rounded-panel bg-surface-muted p-4" data-completed={props.node.completed ? "true" : "false"}>
                <div class="min-w-0">
                  <p class="font-semibold">{props.node.completed ? "Step completed" : "Finished this step?"}</p>
                  <p class="mt-1 text-sm text-muted">Update your progress when you're ready.</p>
                </div>
                <Button variant={props.node.completed ? "secondary" : "primary"} disabled={props.completePending || props.contentLoading} aria-busy={props.completePending} onClick={props.onToggleComplete}>
                  {props.completePending ? "Saving…" : props.node.completed ? "Mark incomplete" : "Mark complete"}
                </Button>
              </div>
            </Show>
            <Show when={nextRequired().reason === "required" && nextRequired().node?.id !== props.node.id ? nextRequired().node : undefined}>
              {(node) => (
                <p class="text-sm text-muted">Next unfinished required step: <a class="font-medium text-brand hover:underline" href={learningStudyPath(props.guideId, node().id)}>{node().title}</a></p>
              )}
            </Show>
            <nav aria-label="Step navigation" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Show when={neighbors().previous} fallback={<a class="study-step-link" href={learningGuidePath(props.guideId)}><span class="text-xs text-muted">← Back</span><strong>Guide overview</strong></a>}>
                {(prev) => <a class="study-step-link" href={learningStudyPath(props.guideId, prev().id)}><span class="text-xs text-muted">← Previous</span><strong class="break-words">{prev().title}</strong></a>}
              </Show>
              <Show when={neighbors().next} fallback={<a class="study-step-link" href={learningGuidePath(props.guideId)}><span class="text-xs text-muted">End of guide</span><strong>Return to overview →</strong></a>}>
                {(next) => <a class="study-step-link text-right" href={learningStudyPath(props.guideId, next().id)}><span class="text-xs text-muted">Next →</span><strong class="break-words">{next().title}</strong></a>}
              </Show>
            </nav>
            <a class="text-xs text-muted hover:text-brand hover:underline" href={learningStructurePath(props.guideId, props.node.id)}>Manage curriculum</a>
          </footer>
        </article>
      </div>
    </div>
  );
}
