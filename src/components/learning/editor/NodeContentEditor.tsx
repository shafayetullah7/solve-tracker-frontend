import { createEffect, createMemo, createSignal, For, onSettled, Show, untrack } from "solid-js";
import type { ApiClient } from "../../../lib/api/client";
import { createLearningAssessmentAuthorApi, type ListedAssessment } from "../../../lib/api/modules/learning-assessment-author.api";
import { learningAssessmentAuthorPath, learningAssessmentLibraryPath } from "../../../lib/learning/paths";
import { useBeforeLeave } from "@solidjs/router";
import type { ContentBlock, ReplaceNodeContentInput } from "../../../lib/api/modules/learning-guides.api";
import { learningStudyPath } from "../../../lib/learning/paths";
import { unreadableContentBlocks } from "../../../lib/learning/content-editor-safety";
import { duplicateLearningBlock } from "../../../lib/learning/duplicate-learning-block";
import { enableLegacyActivityResponse } from "../../../lib/learning/legacy-activity-upgrade";
import { applyReadingFormat, type ReadingFormat } from "../../../lib/learning/reading-formatting";
import { ReadingFormatToolbar } from "./ReadingFormatToolbar";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import { ReadingMarkup } from "../blocks/ReadingMarkup";
import { CalloutBlock, type CalloutTone } from "../blocks/CalloutBlock";
import { MathPreview } from "../blocks/MathPreview";
import { DiagramPreview, isDiagramPayload, type DiagramPayload } from "../blocks/DiagramPreview";
import { DiagramEditor } from "./DiagramEditor";
import { ActivityBlock, isActivityPayload } from "../blocks/ActivityBlock";
import { LearningImageBlock, isLearningImagePayload } from "../blocks/LearningImageBlock";
import { ImageUploadPanel } from "./ImageUploadPanel";
import {
  contentRecoveryKey, discardContentRecovery, readContentRecovery,
  saveContentRecovery, type RecoveredContentDraft,
} from "../../../lib/learning/content-draft-recovery";
import type { LearningImageUploadReceipt } from "../../../lib/learning/learning-image-upload";

type DraftBlock = ReplaceNodeContentInput["blocks"][number];

function fromContent(blocks: readonly ContentBlock[]): DraftBlock[] {
  return blocks.map((block) => {
    if (block.type === "text") {
      return {
        type: "text" as const,
        payload: { body: typeof block.payload.body === "string" ? block.payload.body : "" },
      };
    }
    if (block.type === "callout") {
      return {
        type: "callout" as const,
        payload: {
          tone: block.payload.tone as CalloutTone,
          title: block.payload.title as string,
          body: block.payload.body as string,
        },
      };
    }
    if (block.type === "activity") {
      if (!isActivityPayload(block.payload)) throw new Error("Invalid activity content.");
      return { type: "activity" as const, payload: block.payload };
    }
    if (block.type === "image") {
      if (!isLearningImagePayload(block.payload)) throw new Error("Invalid image content.");
      return { type: "image" as const, payload: {
        mediaId: block.payload.mediaId,
        altText: block.payload.altText,
        ...(block.payload.caption !== undefined ? { caption: block.payload.caption } : {}),
      } };
    }
    if (block.type === "diagram") {
      if (!isDiagramPayload(block.payload)) throw new Error("Invalid diagram content.");
      return { type: "diagram" as const, payload: block.payload };
    }
    if (block.type === "math") {
      return { type: "math" as const, payload: {
        mode: block.payload.mode as "inline" | "display",
        source: block.payload.source as string,
        ...(typeof block.payload.caption === "string" ? { caption: block.payload.caption } : {}),
      } };
    }
    if (block.type === "code") {
      return {
        type: "code" as const,
        payload: {
          language:
            typeof block.payload.language === "string" ? block.payload.language : undefined,
          body: typeof block.payload.body === "string" ? block.payload.body : "",
        },
      };
    }
    if (block.type === "link") {
      return {
        type: "link" as const,
        payload: {
          url: typeof block.payload.url === "string" ? block.payload.url : "https://",
          label: typeof block.payload.label === "string" ? block.payload.label : "Resource",
        },
      };
    }
    if (block.type === "problem") {
      return {
        type: "problem" as const,
        payload: {
          url: typeof block.payload.url === "string" ? block.payload.url : "https://",
          label:
            typeof block.payload.label === "string" && block.payload.label.trim().length > 0
              ? block.payload.label
              : "Practice problem",
        },
      };
    }
    if (block.type === "assessment") {
      return {
        type: "assessment" as const,
        payload: {
          assessmentId:
            typeof block.payload.assessmentId === "string" ? block.payload.assessmentId : "",
          label:
            typeof block.payload.label === "string" && block.payload.label.trim().length > 0
              ? block.payload.label
              : undefined,
        },
      };
    }
    if (block.type === "checklist") {
      const items = Array.isArray(block.payload.items)
        ? block.payload.items.filter(
            (item): item is { id: string; label: string } =>
              typeof item === "object" &&
              item !== null &&
              typeof (item as { id?: string }).id === "string" &&
              typeof (item as { label?: string }).label === "string",
          )
        : [{ id: crypto.randomUUID().slice(0, 8), label: "Item" }];
      return { type: "checklist" as const, payload: { items } };
    }
    throw new Error("Unsupported content block. Refusing to rewrite unknown data.");
  });
}

export type NodeContentEditorProps = {
  guideId: string;
  /** Account-scoped recovery is disabled if no authenticated owner is known. */
  ownerId?: string;
  client?: ApiClient;
  nodeId: string;
  nodeTitle: string;
  contentRevision: string;
  initialBlocks: readonly ContentBlock[];
  savePending: boolean;
  saveState: "idle" | "saving" | "saved" | "error";
  error?: string;
  onSave: (blocks: DraftBlock[], expectedContentRevision: string) => Promise<boolean>;
  onDirtyChange?: (dirty: boolean) => void;
  /** The editor uses the existing shared Cloudinary media upload API. */
  imageUploadsEnabled?: boolean;
  uploadImage?: (file: File, signal?: AbortSignal) => Promise<LearningImageUploadReceipt>;
  disabled?: boolean;
};

export function NodeContentEditor(props: NodeContentEditorProps) {
  const unreadable = untrack(() => unreadableContentBlocks(props.initialBlocks));
  const originalBlocks = untrack(() => props.initialBlocks);
  const initialDraft = untrack(() => unreadable.length ? [] : fromContent(props.initialBlocks));
  const [blocks, setBlocks] = createSignal<DraftBlock[]>(initialDraft);
  const [keys, setKeys] = createSignal(initialDraft.map((_, index) => index));
  let nextKey = initialDraft.length;
  const readingEditors = new Map<number, HTMLTextAreaElement>();
  const [formatWarning, setFormatWarning] = createSignal("");
  const [savedSnapshot, setSavedSnapshot] = createSignal(JSON.stringify(initialDraft));
  const recoveryKey = () => props.ownerId
    ? contentRecoveryKey(props.ownerId, props.guideId, props.nodeId)
    : undefined;
  const [recovered, setRecovered] = createSignal<RecoveredContentDraft | undefined>(
    recoveryKey() ? readContentRecovery(recoveryKey()!) : undefined,
  );
  const [recoveryWarning, setRecoveryWarning] = createSignal("");
  const [attemptedSnapshot, setAttemptedSnapshot] = createSignal("");
  const [saving, setSaving] = createSignal(false);
  const [preview, setPreview] = createSignal(false);
  const [copyStatus, setCopyStatus] = createSignal("");
  const [showImageUpload, setShowImageUpload] = createSignal(false);
  const [assessments, setAssessments] = createSignal<ListedAssessment[]>([]);
  const [assessmentLoadError, setAssessmentLoadError] = createSignal('');
  const [assessmentSelection, setAssessmentSelection] = createSignal('');
  const publishedAssessments = createMemo(() => assessments().filter(item => item.activeRevisionId !== null));
  createEffect(
    () => [props.guideId, props.client] as const,
    ([guideId, client]) => {
      if (!client) return;
      const controller = new AbortController();
      setAssessmentLoadError('');
      void createLearningAssessmentAuthorApi(client).list(guideId, controller.signal).then(items => {
        if (controller.signal.aborted) return;
        setAssessments(items);
        const published = items.find(item => item.activeRevisionId);
        setAssessmentSelection(published?.id ?? '');
      }).catch(cause => {
        if (!controller.signal.aborted)
          setAssessmentLoadError(cause instanceof Error ? cause.message : 'Assessments could not be loaded.');
      });
      return () => controller.abort();
    },
  );
  function attachPublishedAssessment() {
    if (busy() || blocks().length >= 200) return;
    const selected = publishedAssessments().find(item => item.id === assessmentSelection());
    if (!selected) return;
    setKeys(current => [...current, nextKey++]);
    setBlocks(current => [...current, {
      type: 'assessment' as const,
      payload: { assessmentId: selected.id, label: selected.title },
    }]);
  }

  // Unsaved images have no learning_media_links entry yet. Preview with the
  // just-uploaded Cloudinary URL; never persist it inside authored content.
  const [imagePreviews, setImagePreviews] = createSignal<Record<string, string>>({});
  const imageUploadAvailable = () => props.imageUploadsEnabled === true && Boolean(props.uploadImage);
  async function copyDraft() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(unreadable.length ? originalBlocks : blocks(), null, 2));
      setCopyStatus(unreadable.length ? "Original blocks copied as JSON." : "Draft copied as JSON.");
    } catch {
      setCopyStatus("Clipboard unavailable. Keep this editor open and copy the affected content manually.");
    }
  }
  const snapshot = createMemo(() => JSON.stringify(blocks()));
  const invalidActivity = () => {
    const identities = new Set<string>();
    return blocks().some((block) => {
      if (block.type !== "activity") return false;
      if (!isActivityPayload(block.payload)) return true;
      const id = block.payload.activityId;
      if (id && identities.has(id)) return true;
      if (id) identities.add(id);
      return false;
    });
  };
  const invalidImage = () => blocks().some((block) => block.type === "image" && !isLearningImagePayload(block.payload));
  const invalidDiagram = () => blocks().some((block) => block.type === "diagram" && !isDiagramPayload(block.payload));
  const invalidMath = () => blocks().some((block) =>
    block.type === "math" &&
    (!block.payload.source.trim() || block.payload.source.length > 8000 ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(block.payload.source)));
  const dirty = () => snapshot() !== savedSnapshot();
  const busy = () => saving() || props.savePending || Boolean(props.disabled) || unreadable.length > 0;

  createEffect(
    () => [snapshot(), savedSnapshot(), recovered(), recoveryKey()] as const,
    ([value, baseline, copy, key]) => {
      if (!key || copy || unreadable.length > 0) return;
      if (value === baseline) discardContentRecovery(key);
      else saveContentRecovery(key, props.contentRevision, blocks());
    },
  );

  function discardRecovery() {
    const key = recoveryKey();
    if (key) discardContentRecovery(key);
    setRecovered(undefined);
    setRecoveryWarning("");
  }

  function restoreRecovery() {
    const copy = recovered();
    if (!copy || copy.revision !== props.contentRevision || unreadable.length > 0) return;
    if (dirty() && !window.confirm("Replace the current unsaved edits with the recovered copy?")) return;
    try {
      const converted = copy.blocks.map((block, position) => ({
        ...block, id: crypto.randomUUID(), position, schemaVersion: 1,
      })) as ContentBlock[];
      if (unreadableContentBlocks(converted).length) throw new Error("unsupported blocks");
      const normalized = fromContent(converted);
      setBlocks(normalized);
      setKeys(normalized.map((_, index) => index));
      nextKey = normalized.length;
      setAttemptedSnapshot("");
      setRecoveryWarning("Recovered browser draft. Review your changes before saving.");
      setRecovered(undefined);
    } catch {
      setRecoveryWarning("The browser copy contains unsupported blocks and cannot be restored. Discard it to continue.");
    }
  }

  createEffect(() => dirty() || saving(), (value) => { props.onDirtyChange?.(value || unreadable.length > 0); });
  useBeforeLeave((event) => {
    if (!dirty() && !saving()) return;
    event.preventDefault();
    if (!saving() && window.confirm("Leave without saving your latest edits?")) event.retry(true);
  });
  onSettled(() => {
    const guard = (event: BeforeUnloadEvent) => {
      if (!dirty() && !saving()) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  });

  async function save() {
    if (busy() || !dirty() || invalidMath() || invalidDiagram() || invalidActivity() || invalidImage()) return;
    const draft = blocks();
    const submitted = JSON.stringify(draft);
    setAttemptedSnapshot(submitted);
    setSaving(true);
    try {
      if (await props.onSave(draft, props.contentRevision)) {
        setSavedSnapshot(submitted);
        const key = recoveryKey();
        if (key) discardContentRecovery(key);
        setRecovered(undefined);
        setRecoveryWarning("");
      }
    } finally {
      setSaving(false);
    }
  }

  createEffect(
    () => [snapshot(), busy(), savedSnapshot(), attemptedSnapshot()] as const,
    ([value, pending, saved, attempted]) => {
      if (pending || value === saved || value === attempted || invalidMath() || invalidDiagram() || invalidActivity() || invalidImage()) return;
      const timer = setTimeout(() => void save(), 1500);
      return () => clearTimeout(timer);
    },
  );

  function addBlock(type: DraftBlock["type"]) {
    if (props.disabled || type === "assessment" || type === "image" || blocks().length >= 200) return;
    setKeys((current) => [...current, nextKey++]);
    if (type === "text") {
      setBlocks((current) => [...current, { type: "text", payload: { body: "" } }]);
      return;
    }
    if (type === "activity") {
      setBlocks((current) => [...current, { type: "activity", payload: {
        activityId: crypto.randomUUID(),
        title: "Hands-on practice", instructions: "Describe the task to complete.",
      } }]);
      return;
    }
    if (type === "diagram") {
      setBlocks((current) => [...current, { type: "diagram", payload: {
        title: "New diagram", nodes: [{ id: "start", label: "Start", shape: "terminal", x: 500, y: 120 }], edges: [],
      } }]);
      return;
    }
    if (type === "math") {
      setBlocks((current) => [...current, { type: "math", payload: { mode: "display", source: "x^2" } }]);
      return;
    }
    if (type === "code") {
      setBlocks((current) => [...current, { type: "code", payload: { body: "" } }]);
      return;
    }
    if (type === "callout") {
      setBlocks((current) => [...current, { type: "callout", payload: { tone: "note", title: "Important", body: "" } }]);
      return;
    }
    if (type === "link") {
      setBlocks((current) => [
        ...current,
        { type: "link", payload: { url: "https://", label: "Resource" } },
      ]);
      return;
    }
    if (type === "problem") {
      setBlocks((current) => [
        ...current,
        { type: "problem", payload: { url: "https://", label: "Practice problem" } },
      ]);
      return;
    }
    setBlocks((current) => [
      ...current,
      {
        type: "checklist",
        payload: { items: [{ id: crypto.randomUUID().slice(0, 8), label: "Item" }] },
      },
    ]);
  }

  function insertUploadedImage(block: Extract<DraftBlock, { type: "image" }>, previewUrl: string) {
    // The media upload receipt is validated by ImageUploadPanel.
    // Never modify the lesson when the editor became disabled during upload.
    if (busy() || blocks().length >= 200 || !imageUploadAvailable()) return false;
    setImagePreviews((current) => ({ ...current, [block.payload.mediaId]: previewUrl }));
    setKeys((current) => [...current, nextKey++]);
    setBlocks((current) => [...current, block]);
    setShowImageUpload(false);
    return true;
  }

  function duplicateAt(index: number) {
    if (props.disabled || unreadable.length > 0 || blocks().length >= 200) return;
    const source = blocks()[index];
    if (!source) return;
    const cloned = duplicateLearningBlock(source, () => crypto.randomUUID());
    // Update content before mounting the keyed editor for the newly inserted
    // block, otherwise its uncontrolled textarea can initialize as empty.
    setBlocks((current) => {
      const next = current.slice();
      next.splice(index + 1, 0, cloned);
      return next;
    });
    setKeys((current) => {
      const next = current.slice();
      next.splice(index + 1, 0, nextKey++);
      return next;
    });
  }

  function removeAt(index: number) {
    const removed = blocks()[index];
    if (!removed) return;
    const remaining = blocks().filter((_, i) => i !== index);
    // Release the temporary upload URL when no draft block references it.
    // Duplicated image blocks can share a media ID, so preserve their preview.
    if (removed.type === "image" &&
        !remaining.some((block) => block.type === "image" && block.payload.mediaId === removed.payload.mediaId)) {
      setImagePreviews((current) => {
        if (!(removed.payload.mediaId in current)) return current;
        const next = { ...current };
        delete next[removed.payload.mediaId];
        return next;
      });
    }
    setBlocks(remaining);
    setKeys((current) => current.filter((_, i) => i !== index));
  }

  function move(index: number, delta: number) {
    if (index + delta < 0 || index + delta >= keys().length) return;
    setKeys((current) => { const next = current.slice(); const [key] = next.splice(index, 1); next.splice(index + delta, 0, key!); return next; });
    setBlocks((current) => {
      const next = current.slice();
      const target = index + delta;
      if (target < 0 || target >= next.length) return current;
      const [row] = next.splice(index, 1);
      if (!row) return current;
      next.splice(target, 0, row);
      return next;
    });
  }

  function formatText(index: number, blockKey: number, format: ReadingFormat) {
    if (busy()) return;
    const textarea = readingEditors.get(blockKey);
    const block = blocks()[index];
    if (!textarea || !block || block.type !== "text") return;
    const result = applyReadingFormat(block.payload.body, textarea.selectionStart, textarea.selectionEnd, format);
    if (result.text.length > 64000) {
      setFormatWarning("This reading block has reached the 64,000-character limit. Shorten it before adding more formatting.");
      return;
    }
    setFormatWarning("");
    updateText(index, result.text);
    queueMicrotask(() => {
      const field = readingEditors.get(blockKey);
      if (!field) return;
      field.focus();
      field.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  }

  function updateText(index: number, body: string) {
    setBlocks((current) =>
      current.map((block, i) =>
        i === index && block.type === "text" ? { ...block, payload: { body } } : block,
      ),
    );
  }

  function updateCode(index: number, field: "language" | "body", value: string) {
    setBlocks((current) =>
      current.map((block, i) => {
        if (i !== index || block.type !== "code") return block;
        if (field === "language") {
          return { ...block, payload: { ...block.payload, language: value || undefined, body: block.payload.body } };
        }
        return { ...block, payload: { ...block.payload, body: value } };
      }),
    );
  }

  function updateCallout(index: number, field: "tone" | "title" | "body", value: string) {
    setBlocks((current) => current.map((block, i) => {
      if (i !== index || block.type !== "callout") return block;
      if (field === "tone") {
        if (value !== "note" && value !== "tip" && value !== "warning") return block;
        return { ...block, payload: { ...block.payload, tone: value } };
      }
      return { ...block, payload: { ...block.payload, [field]: value } };
    }));
  }

  function enableActivityResponse(index: number) {
    if (busy()) return;
    setBlocks((current) => enableLegacyActivityResponse(current, index, () => crypto.randomUUID()));
  }

  function updateImage(index: number, field: "altText" | "caption", value: string) {
    if (busy()) return;
    setBlocks((current) => current.map((block, i) =>
      i === index && block.type === "image"
        ? { ...block, payload: {
          ...block.payload,
          [field]: field === "caption" && !value ? undefined : value,
        } }
        : block,
    ));
  }

  function updateActivity(index: number, field: "title" | "instructions" | "expectedOutcome" | "estimatedMinutes", value: string) {
    setBlocks((current) => current.map((block, i) => {
      if (i !== index || block.type !== "activity") return block;
      if (field === "estimatedMinutes") {
        const minutes = value.trim() ? Number(value) : undefined;
        return { ...block, payload: { ...block.payload, estimatedMinutes: minutes } };
      }
      return { ...block, payload: { ...block.payload, [field]: field === "expectedOutcome" && !value ? undefined : value } };
    }));
  }

  function updateDiagram(index: number, payload: DiagramPayload) {
    setBlocks((current) => current.map((block, i) =>
      i === index && block.type === "diagram" ? { ...block, payload } : block,
    ));
  }

  function updateMath(index: number, field: "mode" | "source" | "caption", value: string) {
    setBlocks((current) => current.map((block, i) => {
      if (i !== index || block.type !== "math") return block;
      if (field === "mode") {
        if (value !== "inline" && value !== "display") return block;
        return { ...block, payload: { ...block.payload, mode: value } };
      }
      if (field === "source") return { ...block, payload: { ...block.payload, source: value } };
      return { ...block, payload: { ...block.payload, caption: value || undefined } };
    }));
  }

  function updateChecklistLabel(blockIndex: number, itemIndex: number, label: string) {
    setBlocks((current) =>
      current.map((block, i) => {
        if (i !== blockIndex || block.type !== "checklist") return block;
        return {
          ...block,
          payload: {
            items: block.payload.items.map((item, j) =>
              j === itemIndex ? { ...item, label } : item,
            ),
          },
        };
      }),
    );
  }

  function addChecklistItem(blockIndex: number) {
    setBlocks((current) =>
      current.map((block, i) => {
        if (i !== blockIndex || block.type !== "checklist") return block;
        return {
          ...block,
          payload: {
            items: [
              ...block.payload.items,
              { id: crypto.randomUUID().slice(0, 8), label: "Item" },
            ],
          },
        };
      }),
    );
  }

  const saveTone = () => unreadable.length ? "error" : saving() || props.savePending ? "busy" : dirty() ? props.saveState === "error" ? "error" : "dirty" : "saved";
  const saveLabel = () => unreadable.length ? "Editing blocked — unrecognized content" : saving() || props.savePending ? "Saving…" : dirty() ? props.saveState === "error" ? "Save failed — changes retained" : "Unsaved changes" : "All changes saved";

  return (
    <div class="author-document space-y-6">
      <header class="space-y-4 border-b border-line pb-5">
        <p class="text-xs font-semibold uppercase tracking-widest text-muted">Content editor</p>
        <h1 class="study-title">{props.nodeTitle}</h1>
        <div class="flex flex-wrap items-center gap-2">
          <span class="author-save-status mr-auto text-xs text-muted" data-state={saveTone()} role="status">{saveLabel()}</span>
          <Button variant="secondary" disabled={unreadable.length > 0} onClick={() => setPreview(!preview())}>{preview() ? "Back to editing" : "Preview draft"}</Button>
          <Button disabled={busy() || !dirty() || invalidMath() || invalidDiagram() || invalidActivity() || invalidImage()} onClick={() => void save()}>Save now</Button>
          <a class="ui-button" data-variant="ghost" href={learningStudyPath(props.guideId, props.nodeId)}>Study view</a>
        </div>
      </header>
      <Show when={recovered()}>{(copy) => (
        <section class="space-y-3 rounded-panel border border-line bg-surface p-4" aria-label="Unsaved lesson recovery">
          <h2 class="font-semibold">Unsaved lesson edits found in this browser tab</h2>
          <p class="text-sm text-muted">
            {copy().revision === props.contentRevision
              ? "Restore this copy to review and save it, or discard it. Nothing is restored automatically."
              : "The server revision has changed since this copy was saved. To protect newer content, restoration is disabled."}
          </p>
          <div class="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={busy() || copy().revision !== props.contentRevision}
              onClick={restoreRecovery}>Restore lesson edits</Button>
            <Button variant="ghost" disabled={saving()} onClick={discardRecovery}>Discard browser copy</Button>
          </div>
        </section>
      )}</Show>
      <Show when={recoveryWarning()}>{(message) => <p class="text-sm text-muted" role="status">{message()}</p>}</Show>
      <p id="reading-format-help" class="text-xs text-muted">Reading text supports headings (#), **bold**, *italics*, lists, quotes, Markdown tables, links and fenced code. Preview draft shows the formatted reading view. Raw HTML is not rendered.</p>
      <Show when={invalidActivity()}><FormAlert variant="error">Activity needs a title and instructions. Estimated time must be 1–480 minutes.</FormAlert></Show>
      <Show when={invalidImage()}><FormAlert variant="error">Image requires a valid media ID and descriptive alternative text before saving.</FormAlert></Show>
      <Show when={invalidDiagram()}><FormAlert variant="error">Diagram requires a title, nonempty node labels, and valid connections before saving.</FormAlert></Show>
      <Show when={invalidMath()}><FormAlert variant="error">Equation source cannot be empty or contain control characters. Fix it before saving.</FormAlert></Show>
      <Show when={formatWarning()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
      <Show when={unreadable.length > 0}>
        <div class="space-y-2">
          <FormAlert variant="error">This step contains unrecognized or malformed content blocks. Editing and saving are disabled so the original blocks cannot be overwritten. The server still retains them.</FormAlert>
          <Button variant="secondary" onClick={() => void copyDraft()}>Copy original blocks</Button>
          <p class="text-xs text-muted" role="status">{copyStatus()}</p>
        </div>
      </Show>
      <Show when={props.error}>{(message) => <div class="space-y-2"><FormAlert variant="error">{message()}</FormAlert><Button variant="secondary" onClick={() => void copyDraft()}>Copy draft</Button><p class="text-xs text-muted" role="status">{copyStatus()}</p></div>}</Show>
      <Show when={preview()} fallback={
        <fieldset class="min-w-0 space-y-4 border-0 p-0" disabled={props.disabled || unreadable.length > 0}>
          <div class="author-insert flex flex-wrap items-center gap-2">
            <span class="mr-1 text-xs font-medium text-muted">Insert</span>
            <For each={["text", "code", "callout", "math", "diagram", "activity", "checklist", "link", "problem"] as const}>{(type) => <Button type="button" variant="secondary" disabled={props.disabled || blocks().length >= 200} onClick={() => addBlock(type)}>+ {type}</Button>}</For>
            <Show when={props.client}>
              <div class="flex flex-wrap items-center gap-2">
                <select class="ui-field max-w-56 text-sm" aria-label="Select published assessment"
                  value={assessmentSelection()}
                  onChange={event => setAssessmentSelection(event.currentTarget.value)}
                  disabled={busy() || publishedAssessments().length === 0}>
                  <Show when={publishedAssessments().length === 0}>
                    <option value="">No published assessments</option>
                  </Show>
                  <For each={publishedAssessments()}>{item => <option value={item.id}>{item.title}</option>}</For>
                </select>
                <Button type="button" variant="secondary"
                  disabled={busy() || blocks().length >= 200 || !assessmentSelection()}
                  onClick={attachPublishedAssessment}>+ assessment</Button>
                <a class="text-xs text-brand hover:underline" href={learningAssessmentLibraryPath(props.guideId)}>
                  Author assessments
                </a>
              </div>
            </Show>
            <Show when={assessmentLoadError()}>
              {message => <p class="text-xs text-danger" role="alert">{message()}</p>}
            </Show>
            <Show when={imageUploadAvailable()}>
              <Button type="button" variant="secondary"
                disabled={busy() || blocks().length >= 200}
                onClick={() => setShowImageUpload(!showImageUpload())}>+ image</Button>
            </Show>
          </div>
          <Show when={showImageUpload() && imageUploadAvailable() && props.uploadImage}>
            <ImageUploadPanel guideId={props.guideId}
              disabled={busy() || blocks().length >= 200}
              onUpload={props.uploadImage!}
              onInserted={insertUploadedImage}
              onCancel={() => setShowImageUpload(false)} />
          </Show>
          <Show when={blocks().length === 0}><p class="rounded-panel border border-dashed border-line p-8 text-center text-muted">Start by inserting a content block.</p></Show>
      <For each={keys()}>
        {(_key, index) => {
          const block = () => blocks()[index()]!;
          return (
          <section class="author-block space-y-3 rounded-panel border border-line bg-surface p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-xs font-semibold uppercase tracking-wide text-muted"><span class="mr-2 tabular-nums">{String(index() + 1).padStart(2, "0")}</span>{block().type} block</p>
              <div class="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  disabled={index() === 0}
                  onClick={() => move(index(), -1)}
                >
                  Up
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={index() === blocks().length - 1}
                  onClick={() => move(index(), 1)}
                >
                  Down
                </Button>
                <Button type="button" variant="ghost"
                  disabled={blocks().length >= 200} onClick={() => duplicateAt(index())}>
                  Duplicate
                </Button>
                <Button type="button" variant="ghost" class="text-danger" onClick={() => removeAt(index())}>
                  Remove
                </Button>
              </div>
            </div>
            <Show when={(() => { const value = block(); return value.type === "text" ? value : false; })()}>
              {(textBlock) => (
                <div class="space-y-2">
                  <ReadingFormatToolbar disabled={busy()} onFormat={(format) => formatText(index(), _key, format)} />
                  <textarea
                  ref={(element) => readingEditors.set(_key, element)}
                  class="ui-field author-reading-input min-h-[8rem] w-full resize-y" maxlength={64000}
                  aria-label="Reading text"
                  value={textBlock().payload.body}
                  onInput={(event) => updateText(index(), event.currentTarget.value)}
                  aria-describedby="reading-format-help"
                />
                </div>
              )}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "callout" ? value : false; })()}>
              {(callout) => (
                <div class="space-y-3">
                  <label class="block space-y-1 text-sm">
                    <span class="text-muted">Callout type</span>
                    <select class="ui-field w-full" aria-label="Callout type"
                      value={callout().payload.tone}
                      onChange={(event) => updateCallout(index(), "tone", event.currentTarget.value)}
                    >
                      <option value="note">Note</option>
                      <option value="tip">Tip</option>
                      <option value="warning">Warning</option>
                    </select>
                  </label>
                  <label class="block space-y-1 text-sm">
                    <span class="text-muted">Callout heading</span>
                    <input class="ui-field w-full" aria-label="Callout heading" maxlength={160}
                      value={callout().payload.title}
                      onInput={(event) => updateCallout(index(), "title", event.currentTarget.value)}
                    />
                  </label>
                  <label class="block space-y-1 text-sm">
                    <span class="text-muted">Callout body (Markdown)</span>
                    <textarea class="ui-field min-h-[8rem] w-full resize-y" aria-label="Callout body"
                      maxlength={64000} value={callout().payload.body}
                      onInput={(event) => updateCallout(index(), "body", event.currentTarget.value)}
                    />
                  </label>
                </div>
              )}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "image" ? value : false; })()}>
              {(imageBlock) => <div class="space-y-3">
                <LearningImageBlock guideId={props.guideId} payload={imageBlock().payload} previewUrl={imagePreviews()[imageBlock().payload.mediaId]} />
                <p class="break-all text-xs text-muted">Media ID: {imageBlock().payload.mediaId}</p>
                <label class="block space-y-1 text-sm">
                  <span class="text-muted">Image alternative text</span>
                  <input class="ui-field w-full" aria-label="Image alternative text" maxlength={500}
                    value={imageBlock().payload.altText}
                    onInput={(event) => updateImage(index(), "altText", event.currentTarget.value)} />
                </label>
                <label class="block space-y-1 text-sm">
                  <span class="text-muted">Image caption (optional)</span>
                  <input class="ui-field w-full" aria-label="Image caption" maxlength={500}
                    value={imageBlock().payload.caption ?? ""}
                    onInput={(event) => updateImage(index(), "caption", event.currentTarget.value)} />
                </label>
              </div>}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "activity" ? value : false; })()}>
              {(activity) => <div class="space-y-3">
                <Show when={!activity().payload.activityId}>
                  <div class="space-y-2 rounded-control border border-line p-3">
                    <p class="text-sm text-muted">This older activity predates saved learner responses. Its instructions are unchanged.</p>
                    <Button type="button" variant="secondary" onClick={() => enableActivityResponse(index())}>
                      Enable learner responses
                    </Button>
                    <p class="text-xs text-muted">Save this step after enabling to activate private learner drafts.</p>
                  </div>
                </Show>
                <label class="block space-y-1 text-sm"><span class="text-muted">Activity title</span>
                  <input class="ui-field w-full" aria-label="Activity title" maxlength={160}
                    value={activity().payload.title} onInput={(e) => updateActivity(index(), "title", e.currentTarget.value)} />
                </label>
                <label class="block space-y-1 text-sm"><span class="text-muted">Activity instructions (Markdown)</span>
                  <textarea class="ui-field min-h-[8rem] w-full resize-y" aria-label="Activity instructions"
                    maxlength={16000} value={activity().payload.instructions}
                    onInput={(e) => updateActivity(index(), "instructions", e.currentTarget.value)} />
                </label>
                <label class="block space-y-1 text-sm"><span class="text-muted">Expected outcome (optional)</span>
                  <textarea class="ui-field min-h-[5rem] w-full resize-y" aria-label="Expected outcome"
                    maxlength={4000} value={activity().payload.expectedOutcome ?? ""}
                    onInput={(e) => updateActivity(index(), "expectedOutcome", e.currentTarget.value)} />
                </label>
                <label class="block space-y-1 text-sm"><span class="text-muted">Estimated minutes (optional)</span>
                  <input class="ui-field w-full" type="number" min="1" max="480" step="1"
                    aria-label="Estimated minutes" value={activity().payload.estimatedMinutes ?? ""}
                    onInput={(e) => updateActivity(index(), "estimatedMinutes", e.currentTarget.value)} />
                </label>
              </div>}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "diagram" ? value : false; })()}>
              {(diagramBlock) => <DiagramEditor value={diagramBlock().payload}
                onChange={(payload) => updateDiagram(index(), payload)} />}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "math" ? value : false; })()}>
              {(mathBlock) => (
                <div class="space-y-3">
                  <label class="block space-y-1 text-sm">
                    <span class="text-muted">Equation layout</span>
                    <select class="ui-field w-full" aria-label="Equation layout"
                      value={mathBlock().payload.mode}
                      onChange={(event) => updateMath(index(), "mode", event.currentTarget.value)}
                    >
                      <option value="display">Display equation</option>
                      <option value="inline">Inline equation</option>
                    </select>
                  </label>
                  <label class="block space-y-1 text-sm">
                    <span class="text-muted">Equation source (limited TeX)</span>
                    <textarea class="ui-field min-h-[6rem] w-full resize-y font-mono"
                      aria-label="Equation source" maxlength={8000}
                      value={mathBlock().payload.source}
                      onInput={(event) => updateMath(index(), "source", event.currentTarget.value)}
                    />
                  </label>
                  <label class="block space-y-1 text-sm">
                    <span class="text-muted">Equation caption (optional)</span>
                    <input class="ui-field w-full" aria-label="Equation caption" maxlength={240}
                      value={mathBlock().payload.caption ?? ""}
                      onInput={(event) => updateMath(index(), "caption", event.currentTarget.value)}
                    />
                  </label>
                  <MathPreview payload={mathBlock().payload} />
                </div>
              )}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "code" ? value : false; })()}>
              {(codeBlock) => (
                <>
                  <input
                    class="ui-field w-full"
                    aria-label="Code language" maxlength={64}
                    placeholder="Language (optional)"
                    value={codeBlock().payload.language ?? ""}
                    onInput={(event) => updateCode(index(), "language", event.currentTarget.value)}
                  />
                  <textarea
                    class="ui-field author-code-input min-h-[8rem] w-full resize-y font-mono" maxlength={64000}
                    aria-label="Code body"
                    value={codeBlock().payload.body}
                    onInput={(event) => updateCode(index(), "body", event.currentTarget.value)}
                  />
                </>
              )}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "link" ? value : false; })()}>
              {(linkBlock) => (
                <div class="space-y-2">
                  <input
                    class="ui-field w-full"
                    aria-label="Resource label"
                    placeholder="Label"
                    value={linkBlock().payload.label}
                    onInput={(event) =>
                      setBlocks((current) =>
                        current.map((row, i) =>
                          i === index() && row.type === "link"
                            ? { ...row, payload: { ...row.payload, label: event.currentTarget.value } }
                            : row,
                        ),
                      )
                    }
                  />
                  <input
                    class="ui-field w-full"
                    aria-label="Resource URL" maxlength={2048}
                    placeholder="https://example.com"
                    value={linkBlock().payload.url}
                    onInput={(event) =>
                      setBlocks((current) =>
                        current.map((row, i) =>
                          i === index() && row.type === "link"
                            ? { ...row, payload: { ...row.payload, url: event.currentTarget.value } }
                            : row,
                        ),
                      )
                    }
                  />
                </div>
              )}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "problem" ? value : false; })()}>
              {(problemBlock) => (
                <div class="space-y-2">
                  <input
                    class="ui-field w-full"
                    aria-label="Resource label"
                    placeholder="Label"
                    value={problemBlock().payload.label ?? ""}
                    onInput={(event) =>
                      setBlocks((current) =>
                        current.map((row, i) =>
                          i === index() && row.type === "problem"
                            ? { ...row, payload: { ...row.payload, label: event.currentTarget.value } }
                            : row,
                        ),
                      )
                    }
                  />
                  <input
                    class="ui-field w-full"
                    aria-label="Problem URL" maxlength={2048}
                    placeholder="https://leetcode.com/problems/..."
                    value={problemBlock().payload.url}
                    onInput={(event) =>
                      setBlocks((current) =>
                        current.map((row, i) =>
                          i === index() && row.type === "problem"
                            ? { ...row, payload: { ...row.payload, url: event.currentTarget.value } }
                            : row,
                        ),
                      )
                    }
                  />
                </div>
              )}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "assessment" ? value : false; })()}>
              {(assessmentBlock) => (
                <div class="space-y-2">
                  <p class="text-sm font-medium">Linked assessment: {assessmentBlock().payload.label || 'Knowledge check'}</p>
                  <p class="text-xs text-muted">
                    This step links to a published assessment. Author revisions separately; saved attempts retain their original revision.
                  </p>
                  <a class="text-sm text-brand hover:underline"
                    href={learningAssessmentAuthorPath(props.guideId, assessmentBlock().payload.assessmentId)}>
                    Open assessment authoring
                  </a>
                </div>
              )}
            </Show>
            <Show when={(() => { const value = block(); return value.type === "checklist" ? value : false; })()}>
              {(listBlock) => (
                <>
              <For each={listBlock().payload.items}>
                {(item, itemIndex) => (
                  <input
                    class="ui-field w-full"
                    aria-label={`Checklist item ${itemIndex() + 1}`} maxlength={500}
                    value={item.label}
                    onInput={(event) =>
                      updateChecklistLabel(index(), itemIndex(), event.currentTarget.value)
                    }
                  />
                )}
              </For>
              <Button type="button" variant="secondary" disabled={listBlock().payload.items.length >= 100} onClick={() => addChecklistItem(index())}>
                Add item
              </Button>
                </>
              )}
            </Show>
          </section>
          );
        }}
      </For>
      </fieldset>
      }>
        <div class="study-content author-preview">
          <p class="text-xs text-muted">Draft preview · Includes unsaved edits</p>
          <For each={blocks()}>{(block) => (
            <div class="min-w-0">
              <Show when={block.type === "text" ? block : false}>{(row) => <ReadingMarkup body={row().payload.body} />}</Show>
              <Show when={block.type === "callout" ? block : false}>{(row) => <CalloutBlock payload={row().payload} />}</Show>
              <Show when={block.type === "image" ? block : false}>{(row) =>
                <LearningImageBlock guideId={props.guideId} payload={row().payload} previewUrl={imagePreviews()[row().payload.mediaId]} />}</Show>
              <Show when={block.type === "activity" ? block : false}>{(row) => <ActivityBlock payload={row().payload} />}</Show>
              <Show when={block.type === "diagram" ? block : false}>{(row) => <DiagramPreview payload={row().payload} />}</Show>
              <Show when={block.type === "math" ? block : false}>{(row) => <MathPreview payload={row().payload} />}</Show>
              <Show when={block.type === "code" ? block : false}>{(row) => <div class="study-code"><p class="border-b border-line px-4 py-2 text-xs text-muted">{row().payload.language || "Code"}</p><pre><code>{row().payload.body}</code></pre></div>}</Show>
              <Show when={block.type === "checklist" ? block : false}>{(row) => <section class="study-activity"><h2 class="font-semibold">Checklist</h2><ul class="mt-2 list-disc space-y-2 pl-5"><For each={row().payload.items}>{(item) => <li>{item.label}</li>}</For></ul></section>}</Show>
              <Show when={block.type === "link" || block.type === "problem" ? block : false}>{(row) => <div class="study-resource"><p class="text-xs uppercase text-muted">{row().type}</p><p class="font-medium">{row().payload.label}</p><p class="break-all text-sm text-muted">{row().payload.url}</p></div>}</Show>
              <Show when={block.type === "assessment" ? block : false}>{(row) => <div class="study-activity"><p class="text-xs text-muted">Knowledge check</p><p class="font-medium">{row().payload.label || "Assessment"}</p></div>}</Show>
            </div>
          )}</For>
        </div>
      </Show>
    </div>
  );
}
