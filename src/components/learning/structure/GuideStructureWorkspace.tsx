import { IconArrowDown, IconArrowUp, IconEdit, IconIndent, IconOutdent, IconPlus } from "../../../icons";
import { LearningPageHeader } from "../LearningPageHeader";
import { For, Show, createEffect, createMemo, createSignal } from "solid-js";
import type {
  MoveNodeInput,
  TreeResponse,
} from "../../../lib/api/modules/learning-guides.api";
import {
  completionMode,
  type WritableCompletionMode,
} from "../../../lib/learning/completion-modes";
import {
  indentNode,
  moveSibling,
  outdentNode,
} from "../../../lib/learning/placement";
import {
  learningEditPath,
  learningGuidePath,
  learningStudyPath,
} from "../../../lib/learning/paths";
import { GuideOutline } from "../outline/GuideOutline";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { ConfirmDialog } from "../../ui/ConfirmDialog";

export type StructureApi = {
  moveNode: (nodeId: string, input: MoveNodeInput) => Promise<unknown>;
  patchNode: (
    nodeId: string,
    input: {
      title?: string;
      required?: boolean;
      completionMode?: WritableCompletionMode;
      draft?: boolean;
      expectedStructureRevision: string;
      operationId: string;
    },
  ) => Promise<unknown>;
  createNode: (input: {
    title: string;
    parentId: string | null;
    beforeNodeId: string | null;
    required: boolean;
    completionMode: WritableCompletionMode;
    expectedStructureRevision: string;
    operationId: string;
  }) => Promise<unknown>;
  deleteNode: (nodeId: string, expectedStructureRevision: string) => Promise<unknown>;
  restoreNode: (nodeId: string, input: MoveNodeInput) => Promise<unknown>;
};

export type GuideStructureWorkspaceProps = {
  guideId: string;
  guideTitle: string;
  embedded?: boolean;
  disabled?: boolean;
  tree: TreeResponse;
  selectedId: string | undefined;
  onSelect: (nodeId: string) => void;
  recoverable: readonly { id: string; title: string }[];
  pending: boolean;
  error?: string;
  onClearError: () => void;
  onError: (message: string) => void;
  onReload: () => Promise<void>;
  api: StructureApi;
};

export function GuideStructureWorkspace(props: GuideStructureWorkspaceProps) {
  const [deleteOpen, setDeleteOpen] = createSignal(false);
  const [mutating, setMutating] = createSignal(false);
  const busy = () => props.pending || mutating() || Boolean(props.disabled);
  const [titleDraft, setTitleDraft] = createSignal("");
  const selected = createMemo(() =>
    props.tree.nodes.find((n) => n.id === props.selectedId),
  );

  const syncTitle = () => {
    const node = selected();
    if (node) setTitleDraft(node.title);
  };
  let lastSelectedId: string | undefined;
  let lastServerTitle: string | undefined;
  createEffect(
    () => [selected()?.id, selected()?.title] as const,
    ([id, title]) => {
      if (title === undefined) return;
      // Refresh a clean title, but never replace an unsaved local edit.
      if (id !== lastSelectedId || titleDraft() === lastServerTitle) {
        setTitleDraft(title);
      }
      lastSelectedId = id;
      lastServerTitle = title;
    },
  );

  const titleChanged = () => Boolean(selected() && titleDraft().trim() !== selected()!.title);
  function confirmTitleDiscard(): boolean {
    return !titleChanged() || window.confirm("Discard your unsaved step title? Save title first to keep it.");
  }
  function selectStep(nodeId: string) {
    if (busy() || nodeId === props.selectedId || !confirmTitleDiscard()) return;
    props.onSelect(nodeId);
  }
  function allowNavigation(event: MouseEvent) {
    if (!confirmTitleDiscard()) event.preventDefault();
  }

  async function runMutation(task: () => Promise<unknown>, confirmDiscard = true) {
    if (busy() || (confirmDiscard && !confirmTitleDiscard())) return;
    setMutating(true);
    props.onClearError();
    try {
      await task();
      await props.onReload();
      syncTitle();
    } catch (cause: unknown) {
      props.onError(cause instanceof Error ? cause.message : "Structure update failed.");
    } finally {
      setMutating(false);
    }
  }

  async function placementMove(
    nodeId: string,
    parentId: string | null,
    beforeNodeId: string | null,
  ) {
    const api = props.api;
    const revision = props.tree.structureRevision;
    await runMutation(() =>
      api.moveNode(nodeId, {
        parentId,
        beforeNodeId,
        expectedStructureRevision: revision,
        operationId: crypto.randomUUID(),
      }),
    );
  }

  async function handleSibling(direction: "up" | "down") {
    const id = props.selectedId;
    if (!id) return;
    const target = moveSibling(props.tree.nodes, id, direction);
    if (!target) return;
    await placementMove(id, target.parentId, target.beforeNodeId);
  }

  async function handleIndent() {
    const id = props.selectedId;
    if (!id) return;
    const target = indentNode(props.tree.nodes, id);
    if (!target) return;
    await placementMove(id, target.parentId, target.beforeNodeId);
  }

  async function handleOutdent() {
    const id = props.selectedId;
    if (!id) return;
    const target = outdentNode(props.tree.nodes, id);
    if (!target) return;
    await placementMove(id, target.parentId, target.beforeNodeId);
  }

  async function saveMetadata() {
    const node = selected();
    if (!node) return;
    const title = titleDraft().trim();
    if (!title) return;
    const api = props.api;
    const revision = props.tree.structureRevision;
    await runMutation(() =>
      api.patchNode(node.id, {
        title,
        expectedStructureRevision: revision,
        operationId: crypto.randomUUID(),
      }),
      false,
    );
  }

  async function setDraft(draft: boolean) {
    const node = selected();
    if (!node || node.draft === draft) return;
    const api = props.api;
    const revision = props.tree.structureRevision;
    await runMutation(() =>
      api.patchNode(node.id, { draft, expectedStructureRevision: revision, operationId: crypto.randomUUID() }),
      false,
    );
  }

  async function addChild() {
    const parent = selected();
    if (!parent) return;
    const title = "New step";
    const api = props.api;
    const revision = props.tree.structureRevision;
    await runMutation(() =>
      api.createNode({
        title,
        parentId: parent.id,
        beforeNodeId: null,
        required: true,
        completionMode: completionMode.Structural,
        expectedStructureRevision: revision,
        operationId: crypto.randomUUID(),
      }),
    );
  }

  async function confirmDelete() {
    const node = selected();
    if (!node) return;
    const api = props.api;
    const revision = props.tree.structureRevision;
    await runMutation(() =>
      api.deleteNode(node.id, revision),
    );
    setDeleteOpen(false);
  }

  async function restore(itemId: string) {
    const api = props.api;
    const revision = props.tree.structureRevision;
    await runMutation(() => api.restoreNode(itemId, {
      parentId: null,
      beforeNodeId: null,
      expectedStructureRevision: revision,
      operationId: crypto.randomUUID(),
    }));
  }

  function onTreeKeyDown(event: KeyboardEvent) {
    if (!props.selectedId || busy()) return;
    if (event.altKey && event.key === "ArrowUp") {
      event.preventDefault();
      void handleSibling("up");
    }
    if (event.altKey && event.key === "ArrowDown") {
      event.preventDefault();
      void handleSibling("down");
    }
  }

  return (
    <div class={props.embedded ? "min-w-0 space-y-4" : "grid min-w-0 gap-6 lg:grid-cols-[minmax(15rem,22rem)_minmax(0,1fr)] lg:items-start"}>
      <Show when={!props.embedded}>
        <LearningPageHeader class="lg:col-span-2" title={props.guideTitle} eyebrow="Curriculum management"
          backHref={learningGuidePath(props.guideId)} backLabel="Guide overview" onBack={allowNavigation} />
      </Show>
      <Show when={!props.embedded}>
      <div onKeyDown={onTreeKeyDown} tabindex={0} class="min-w-0 rounded-panel border border-line bg-surface p-4">
        <h2 class="mb-2 font-semibold">Curriculum</h2>
        <p class="mb-4 text-xs text-muted">Alt+↑/↓ reorder. Select a step to edit.</p>
        <GuideOutline
          guideId={props.guideId}
          nodes={props.tree.nodes}
          currentNodeId={props.selectedId}
          onSelect={selectStep}
          onNavigate={allowNavigation}
        />
      </div>
      </Show>
      <div class="space-y-4">
        <Show when={props.error}>
          {(message) => <FormAlert variant="error">{message()}</FormAlert>}
        </Show>
        <Show when={selected()} fallback={<p class="text-muted">Select a step in the tree.</p>}>
          {(node) => (
            <section class={props.embedded ? "space-y-4" : "space-y-4 rounded-panel border border-line bg-surface p-4"}>
              <label class="block text-xs font-medium text-muted" for="structure-step-title">Step title</label>
              <div class="flex flex-wrap items-stretch gap-2">
                <input
                  id="structure-step-title"
                  class="ui-field min-w-0 flex-1 basis-60 text-lg font-medium"
                  value={titleDraft()}
                  disabled={busy()}
                  onInput={(e) => setTitleDraft(e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && titleDraft().trim() && titleDraft().trim() !== selected()?.title) void saveMetadata();
                  }}
                />
                <Button type="button" disabled={busy() || !titleDraft().trim() || titleDraft().trim() === selected()?.title} onClick={() => void saveMetadata()}>
                  Save title
                </Button>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <div role="group" aria-label="Reorder curriculum step" class="inline-flex flex-wrap items-center gap-1 rounded-control border border-line-soft bg-surface-muted/40 p-1">
                  <Button type="button" variant="ghost" class="structure-move"
                    disabled={busy() || !props.selectedId || !moveSibling(props.tree.nodes, props.selectedId, "up")}
                    onClick={() => void handleSibling("up")}>
                    <IconArrowUp class="h-4 w-4 shrink-0" />Move up
                  </Button>
                  <Button type="button" variant="ghost" class="structure-move"
                    disabled={busy() || !props.selectedId || !moveSibling(props.tree.nodes, props.selectedId, "down")}
                    onClick={() => void handleSibling("down")}>
                    <IconArrowDown class="h-4 w-4 shrink-0" />Move down
                  </Button>
                  <Button type="button" variant="ghost" class="structure-move"
                    disabled={busy() || !props.selectedId || !indentNode(props.tree.nodes, props.selectedId)}
                    onClick={() => void handleIndent()}>
                    <IconIndent class="h-4 w-4 shrink-0" />Indent
                  </Button>
                  <Button type="button" variant="ghost" class="structure-move"
                    disabled={busy() || !props.selectedId || !outdentNode(props.tree.nodes, props.selectedId)}
                    onClick={() => void handleOutdent()}>
                    <IconOutdent class="h-4 w-4 shrink-0" />Outdent
                  </Button>
                </div>
                <Button type="button" variant="secondary" disabled={busy()} onClick={() => void addChild()}>
                  <IconPlus class="h-4 w-4 shrink-0" />Add child
                </Button>
              </div>
              <Show when={!props.embedded}>
                <div class="flex flex-wrap gap-2 border-t border-line-soft pt-4">
                  <a class="ui-button inline-flex" data-variant="secondary"
                    href={learningEditPath(props.guideId, node().id)} onClick={allowNavigation}>
                    <IconEdit class="h-4 w-4 shrink-0" />Edit content
                  </a>
                  <a class="ui-button inline-flex" data-variant="ghost"
                    href={learningStudyPath(props.guideId, node().id)} onClick={allowNavigation}>
                    Study
                  </a>
                </div>
              </Show>
              <label class="flex cursor-pointer items-start gap-3 rounded-control border border-line p-3">
                <input type="checkbox" class="mt-0.5 size-5 shrink-0 accent-brand" checked={node().draft} disabled={busy()}
                  aria-describedby="structure-step-draft-hint"
                  onChange={(event) => void setDraft(event.currentTarget.checked)} />
                <span class="min-w-0">
                  <span class="block text-label font-semibold">Draft</span>
                  <span id="structure-step-draft-hint" class="block text-sm text-muted">
                    Hide this step and the steps inside it from readers of your public guide until it’s ready.
                  </span>
                </span>
              </label>
              <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-3">
                <span class="text-xs text-muted">Changes to the structure take effect immediately.</span>
                <Button
                  type="button"
                  variant="ghost"
                  class="text-danger"
                  disabled={busy()}
                  onClick={() => setDeleteOpen(true)}
                >
                  Delete subtree
                </Button>
              </div>
            </section>
          )}
        </Show>
        <Show when={props.recoverable.length > 0}>
          <section class="rounded-panel border border-line p-4">
            <h2 class="text-label font-semibold">Recoverable steps</h2>
            <ul class="mt-2 space-y-2">
              <For each={props.recoverable}>
                {(item) => (
                  <li class="flex flex-wrap items-center justify-between gap-2">
                    <span>{item.title}</span>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={busy()}
                      onClick={() => void restore(item.id)}
                    >
                      Restore
                    </Button>
                  </li>
                )}
              </For>
            </ul>
          </section>
        </Show>
      </div>
      <ConfirmDialog
        open={deleteOpen()}
        title="Delete step and children?"
        description="This soft-deletes the subtree. You can restore from recovery within the retention window."
        confirmLabel="Delete"
        confirmTone="danger"
        pending={busy()}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}