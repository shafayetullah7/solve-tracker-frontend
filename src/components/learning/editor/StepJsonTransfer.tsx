import { createEffect, createSignal, createUniqueId, For, Show } from "solid-js";
import type { ContentBlock } from "../../../lib/api/modules/learning-guides.api";
import type { StepExport, StepImportResult } from "../../../lib/api/modules/learning-portability.api";
import { downloadTextFile, fileSafeName } from "../../../lib/learning/download-file";
import {
  describeManualBlocks,
  manualBlockCounts,
  readStepJson,
  stepImportProblems,
  type StepJsonReading,
} from "../../../lib/learning/step-json";
import { IconChevronDown } from "../../../icons/IconChevronDown";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";

const MAX_FILE_BYTES = 9 * 1024 * 1024;

type Props = {
  nodeTitle: string;
  /** The step's saved content: what an export contains and an import replaces. */
  savedBlocks: readonly ContentBlock[];
  /** The editor has edits that are not saved yet. */
  dirty: boolean;
  disabled?: boolean;
  onExport: () => Promise<StepExport>;
  /** Replaces the step's content; rejects with the server's reason. */
  onImport: (document: unknown, operationId: string) => Promise<StepImportResult>;
};

/** Export a step's content as JSON, or replace it from JSON. */
export function StepJsonTransfer(props: Props) {
  const id = createUniqueId();
  let menu: HTMLDetailsElement | undefined;
  let dialog: HTMLDialogElement | undefined;
  const [open, setOpen] = createSignal(false);
  const [exporting, setExporting] = createSignal(false);
  const [status, setStatus] = createSignal("");
  const [source, setSource] = createSignal("");
  const [fileName, setFileName] = createSignal<string>();
  const [reading, setReading] = createSignal<StepJsonReading>();
  const [importing, setImporting] = createSignal(false);
  const [problem, setProblem] = createSignal<{ message: string; details: string[] }>();
  // One operation per document, so retrying after a lost response replays it.
  let operation: { source: string; id: string } | undefined;

  const savedManual = () => manualBlockCounts(props.savedBlocks);
  const leftOut = () => describeManualBlocks(savedManual());

  createEffect(() => open(), (isOpen) => {
    if (!dialog) return;
    if (isOpen && !dialog.open) dialog.showModal();
    else if (!isOpen && dialog.open) dialog.close();
  });

  async function exportJson() {
    if (exporting() || props.disabled) return;
    if (menu) menu.open = false;
    setExporting(true);
    setStatus("");
    try {
      const document = await props.onExport();
      downloadTextFile(JSON.stringify(document, null, 2) + "\n", `${fileSafeName(props.nodeTitle, "step")}.step.json`, "application/json");
      const notes = [
        leftOut() ? `${leftOut()} left out; add quizzes and images to a step manually.` : "",
        props.dirty ? "Unsaved edits aren’t included." : "",
      ].filter(Boolean).join(" ");
      setStatus(`Step JSON downloaded.${notes ? " " + notes : ""}`);
    } catch (cause) {
      setStatus(cause instanceof Error ? cause.message : "Could not export this step.");
    } finally {
      setExporting(false);
    }
  }

  function openImport() {
    if (props.disabled) return;
    if (menu) menu.open = false;
    setStatus("");
    setSource("");
    setFileName(undefined);
    setReading(undefined);
    setProblem(undefined);
    setOpen(true);
  }

  function closeImport() {
    if (importing()) return;
    setOpen(false);
  }

  function changeSource(text: string, name?: string) {
    setSource(text);
    setFileName(name);
    setProblem(undefined);
    setReading(text.trim() ? readStepJson(text) : undefined);
  }

  async function chooseFile(file: File) {
    if (file.size > MAX_FILE_BYTES) {
      setReading({ ok: false, message: "This file is too large to import into one step." });
      return;
    }
    changeSource(await file.text(), file.name);
  }

  async function confirmImport() {
    const current = reading();
    if (!current?.ok || importing()) return;
    if (operation?.source !== source()) operation = { source: source(), id: crypto.randomUUID() };
    setImporting(true);
    setProblem(undefined);
    try {
      await props.onImport(current.document, operation.id);
      operation = undefined;
      setOpen(false);
    } catch (cause) {
      setProblem(stepImportProblems(cause));
    } finally {
      setImporting(false);
    }
  }

  const ready = () => {
    const current = reading();
    return current?.ok ? current : undefined;
  };

  return (
    <>
      <details ref={menu} class="relative" onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}>
        <summary class="ui-button list-none cursor-pointer [&::-webkit-details-marker]:hidden" data-variant="secondary"
          aria-disabled={props.disabled ? "true" : undefined}>
          {exporting() ? "Exporting…" : "JSON"}
          <IconChevronDown class="h-4 w-4 shrink-0" />
        </summary>
        <div class="absolute right-0 z-20 mt-2 w-64 max-w-[calc(100vw-2rem)] space-y-1 rounded-panel border border-line bg-surface p-2 shadow-panel">
          <Button class="w-full justify-start" variant="ghost" disabled={props.disabled || exporting()} onClick={() => void exportJson()}>Export step JSON</Button>
          <Button class="w-full justify-start" variant="ghost" disabled={props.disabled} onClick={openImport}>Import step JSON…</Button>
          <p class="px-3 pb-1 text-xs text-muted">Uses the same block format as guide JSON. Quizzes and images are added manually.</p>
        </div>
      </details>
      <Show when={status()}><p class="w-full text-xs text-muted" role="status">{status()}</p></Show>

      <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} aria-busy={importing() ? "true" : undefined}
        class="ui-dialog ui-dialog-lg z-50 w-full rounded-panel border border-line bg-surface p-6 shadow-panel backdrop:bg-ink/55"
        onCancel={(event) => { event.preventDefault(); closeImport(); }}
        onClose={() => { if (open() && !importing()) setOpen(false); }}>
        <h2 id={`${id}-title`} class="ui-dialog-title text-section font-semibold tracking-tight">Import step JSON</h2>
        <p id={`${id}-description`} class="mt-2 text-label text-muted">
          Replaces the content of “{props.nodeTitle}”. The step’s title, settings and child steps stay the same.
          Quiz and image blocks in the file are skipped; add those manually.
        </p>
        <div class="mt-5 space-y-4">
          <label class="block space-y-2">
            <span class="text-sm font-medium">Upload a .json file</span>
            <input type="file" accept=".json,application/json" disabled={importing()}
              class="block w-full text-sm text-muted file:mr-3 file:rounded-control file:border file:border-line file:bg-surface-muted file:px-3 file:py-2 file:text-ink"
              onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void chooseFile(file); }} />
          </label>
          <label class="block space-y-2">
            <span class="text-sm font-medium">Or paste step JSON</span>
            <textarea class="ui-field min-h-48 w-full resize-y font-mono text-sm leading-relaxed" value={fileName() ? "" : source()}
              disabled={importing()} spellcheck="false"
              placeholder={'{ "schemaVersion": 1, "title": "Step", "blocks": [ { "type": "text", "payload": { "body": "…" } } ] }'}
              onInput={(event) => changeSource(event.currentTarget.value)} />
          </label>
          <Show when={fileName()}>{(name) => <p class="text-sm text-muted">Using <span class="font-medium text-ink">{name()}</span>.</p>}</Show>

          <Show when={reading()?.ok === false ? (reading() as { message: string }).message : undefined}>
            {(message) => <FormAlert variant="error">{message()}</FormAlert>}
          </Show>
          <Show when={ready()}>{(preview) => (
            <div class="space-y-1 rounded-control border border-line-soft bg-surface-muted/40 p-3 text-sm" aria-live="polite">
              <p class="font-medium">
                {preview().blockCount} {preview().blockCount === 1 ? "block replaces" : "blocks replace"} the {props.savedBlocks.length} saved {props.savedBlocks.length === 1 ? "block" : "blocks"} in this step.
              </p>
              <Show when={describeManualBlocks(preview().skipped)}>{(skipped) => <p class="text-muted">{skipped()} in the file will be skipped.</p>}</Show>
              <Show when={leftOut()}>{(removed) => <p class="text-muted">This step’s {removed()} will be removed. Add them again after importing.</p>}</Show>
              <Show when={props.dirty}><p class="text-danger">Unsaved edits in this step will be discarded.</p></Show>
            </div>
          )}</Show>

          <Show when={problem()}>{(found) => (
            <div class="space-y-2">
              <FormAlert variant="error">{found().message}</FormAlert>
              <Show when={found().details.length}>
                <ul class="list-disc space-y-1 pl-5 font-mono text-xs text-danger">
                  <For each={found().details}>{(detail) => <li class="wrap-anywhere">{detail}</li>}</For>
                </ul>
              </Show>
            </div>
          )}</Show>
        </div>
        <div class="ui-dialog-actions mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" disabled={importing()} onClick={closeImport}>Cancel</Button>
          <Button variant="danger" disabled={!ready() || importing()} aria-busy={importing()} onClick={() => void confirmImport()}>
            {importing() ? "Importing…" : "Replace content"}
          </Button>
        </div>
      </dialog>
    </>
  );
}
