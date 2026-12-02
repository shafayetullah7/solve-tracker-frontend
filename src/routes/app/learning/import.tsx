import { Meta, Title } from "@solidjs/meta";
import { useNavigate } from "@solidjs/router";
import { createMemo, createSignal, For, onCleanup, Show } from "solid-js";
import { AppPageContainer } from "../../../components/app/AppPageContainer";
import { LearningFeatureGate } from "../../../components/learning/LearningFeatureGate";
import { Button } from "../../../components/ui/Button";
import { FormAlert } from "../../../components/ui/FormAlert";
import { useAuth } from "../../../lib/auth/context";
import { createLearningPortabilityApi } from "../../../lib/api/modules/learning-portability.api";
import { learningGuidePath, learningLibraryPath } from "../../../lib/learning/paths";
import { markdownImportExample, jsonImportExample } from "../../../lib/learning/import-examples";
import { matchingImportPreview, previewRows, type ImportFormat as Format, type ReviewedImport as Preview } from "../../../lib/learning/import-preview";

const MAX_SOURCE = 8_388_608;
const MAX_FILE_BYTES = MAX_SOURCE * 4;
const example = markdownImportExample;


export default function LearningImportPage() {
  const auth = useAuth();
  const navigate = useNavigate();
  const api = createLearningPortabilityApi(auth.productClient);
  const [format, setFormat] = createSignal<Format>("markdown");
  const [content, setContent] = createSignal("");
  const [preview, setPreview] = createSignal<Preview>();
  const [stage, setStage] = createSignal<"source" | "review">("source");
  const [error, setError] = createSignal<string>();
  const [pending, setPending] = createSignal<"file" | "preview" | "commit">();
  const [fileName, setFileName] = createSignal("");
  const [copyMessage, setCopyMessage] = createSignal("");
  const [uncertain, setUncertain] = createSignal(false);
  const [expired, setExpired] = createSignal(false);
  const [showAll, setShowAll] = createSignal(false);
  let alive = true;
  let controller: AbortController | undefined;
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => { alive = false; controller?.abort(); if (expiryTimer) clearTimeout(expiryTimer); });

  const matchingPreview = () => {
    return expired() ? undefined : matchingImportPreview(preview(), content(), format(), Date.now());
  };
  const outline = createMemo(() => previewRows(matchingPreview()?.response.guidePreview.nodes ?? []));
  const visibleRows = () => showAll() ? outline().rows : outline().rows.slice(0, 80);
  const canPreview = () => !pending() && !uncertain() && content().trim().length > 0 && content().length <= MAX_SOURCE;

  function changeSource(value: string, nextFormat = format()) {
    if (pending() || uncertain()) return;
    setContent(value);
    setFormat(nextFormat);
    setStage("source");
    setError(undefined);
    setFileName("");
    setCopyMessage("");
  }

  async function copyExample() {
    try {
      await navigator.clipboard.writeText(format() === "markdown" ? markdownImportExample : jsonImportExample);
      if (alive) setCopyMessage("Example copied.");
    } catch {
      if (alive) setCopyMessage("Could not copy. Check clipboard permission.");
    }
  }

  async function readFile(file: File) {
    if (pending() || uncertain()) return;
    if (file.size > MAX_FILE_BYTES) { setError("This file is too large for import."); return; }
    if (!/\.(md|markdown|json|txt)$/i.test(file.name)) { setError("Choose a Markdown, JSON or plain text file."); return; }
    setPending("file");
    setError(undefined);
    try {
      const source = await file.text();
      if (!alive) return;
      if (source.length > MAX_SOURCE) throw new Error("This source exceeds the import limit.");
      setContent(source);
      setFormat(/\.json$/i.test(file.name) ? "json" : /\.(md|markdown)$/i.test(file.name) ? "markdown" : format());
      setFileName(file.name);
      setStage("source");
    } catch (cause) {
      if (alive) setError(cause instanceof Error ? cause.message : "Could not read file.");
    } finally {
      if (alive) setPending(undefined);
    }
  }

  async function runPreview() {
    if (!canPreview()) return;
    const existing = matchingPreview();
    if (existing && Date.parse(existing.response.expiresAt) > Date.now()) { setStage("review"); return; }
    if (format() === "json") {
      try { JSON.parse(content()); } catch { setError("Invalid JSON syntax. Correct the source before previewing."); return; }
    }
    const source = content();
    const inputFormat = format();
    setPending("preview");
    setError(undefined);
    controller?.abort();
    const request = new AbortController();
    controller = request;
    try {
      const response = await api.preview({ format: inputFormat, content: source }, request.signal);
      if (!alive || request.signal.aborted || source !== content() || inputFormat !== format()) return;
      const expiry = Date.parse(response.expiresAt);
      if (!Number.isFinite(expiry) || expiry <= Date.now()) throw new Error("The preview has expired. Generate a new preview.");
      setPreview({ source, format: inputFormat, response, operationId: crypto.randomUUID() });
      setExpired(false);
      if (expiryTimer) clearTimeout(expiryTimer);
      expiryTimer = setTimeout(() => setExpired(true), Math.min(expiry - Date.now(), 2_147_483_647));
      setShowAll(false);
      setStage("review");
    } catch (cause) {
      if (alive && !request.signal.aborted) setError(cause instanceof Error ? cause.message : "Could not validate import.");
    } finally {
      if (alive && !request.signal.aborted) setPending(undefined);
    }
  }

  async function commit() {
    const row = matchingPreview();
    if (!row || pending() || !outline().valid || row.response.guidePreview.nodeCount === 0 || row.response.guidePreview.nodeCount !== outline().rows.length) return;
    if (Date.parse(row.response.expiresAt) <= Date.now()) { setExpired(true); return; }
    setPending("commit");
    setError(undefined);
    try {
      const receipt = await api.commit(row.response.importId, { operationId: row.operationId });
      if (!alive) return;
      setUncertain(false);
      navigate(learningGuidePath(receipt.resourceId));
    } catch (cause) {
      if (!alive) return;
      // A failed response can follow a successful creation. Do not silently start a new import.
      setUncertain(true);
      setError(cause instanceof Error ? cause.message : "Could not confirm the import.");
    } finally {
      if (alive) setPending(undefined);
    }
  }

  return (
    <LearningFeatureGate>
      <Title>Import guide</Title>
      <Meta name="robots" content="noindex" />
      <AppPageContainer layout="wide">
        <div class="mx-auto max-w-5xl space-y-6">
          <header class="space-y-3">
            <a href={learningLibraryPath()} class="text-sm font-medium text-brand hover:underline">← All guides</a>
            <p class="text-xs font-semibold uppercase tracking-widest text-muted">Learning workspace</p>
            <h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">Bring your curriculum into Practice</h1>
            <p class="max-w-2xl text-muted">Start with a Markdown document or a supported portable guide. Inspect the curriculum structure before creating a private guide.</p>
          </header>
          <ol class="import-stages" aria-label="Import progress">
            <li data-active={stage() === "source"} aria-current={stage() === "source" ? "step" : undefined}><span>1</span><div>Source<small>Choose or paste</small></div></li>
            <li data-active={stage() === "review"} aria-current={stage() === "review" ? "step" : undefined}><span>2</span><div>Review<small>Validate structure</small></div></li>
            <li><span>3</span><div>Import<small>Create private guide</small></div></li>
          </ol>
          <Show when={error()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
          <Show when={stage() === "source"} fallback={
            <Show when={matchingPreview()} fallback={<section class="import-surface space-y-3"><h2 class="text-xl font-semibold">Preview expired</h2><p class="text-muted">Return to the source to create a fresh preview. Check your library first if an import was already attempted.</p><a class="ui-button" data-variant="secondary" href={learningLibraryPath()}>Check guide library</a><Show when={!uncertain()}><Button onClick={() => setStage("source")}>Back to source</Button></Show></section>}>
              {(row) => <div class="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start">
                <section class="import-surface space-y-4">
                  <p class="text-xs font-semibold uppercase tracking-widest text-muted">Server preview</p>
                  <h2 class="break-words text-2xl font-semibold tracking-tight">{row().response.guidePreview.title}</h2>
                  <p class="text-sm text-muted">{row().response.guidePreview.nodeCount} steps · {row().format === "markdown" ? "Headings and lesson text/code" : "Portable JSON v1"}</p>
                  <Show when={!outline().valid || row().response.guidePreview.nodeCount !== outline().rows.length}><FormAlert variant="error">The preview hierarchy is inconsistent. Import is blocked until the source is corrected.</FormAlert></Show>
                  <div class="max-h-[32rem] overflow-y-auto rounded-control border border-line bg-canvas p-3">
                    <Show when={outline().rows.length > 0} fallback={<p class="p-3 text-sm text-muted">No steps found. Add headings or nodes before importing.</p>}>
                      <ol class="space-y-1">
                        <For each={visibleRows()}>{(item) => <li class="flex min-w-0 items-start gap-2 rounded-control px-2 py-2 text-sm" style={{ "padding-left": `${0.5 + Math.min(item.depth, 8) * 0.7}rem` }}><span aria-hidden="true" class="shrink-0 text-muted">{item.depth === 0 ? "▾" : "·"}</span><span class="min-w-0 break-words [overflow-wrap:anywhere]">{item.node.title}</span></li>}</For>
                      </ol>
                      <Show when={outline().rows.length > 80}><Button variant="ghost" onClick={() => setShowAll(!showAll())}>{showAll() ? "Show first 80 steps" : `Show all ${outline().rows.length} steps`}</Button></Show>
                    </Show>
                  </div>
                </section>
                <aside class="import-surface space-y-4">
                  <h2 class="text-lg font-semibold">Before importing</h2>
                  <Show when={row().format === "markdown"} fallback={<p class="text-sm text-muted">Portable JSON restores curriculum and authored assessments, but cannot transfer images between accounts. Export of guides with image blocks is unavailable. Learner progress, attempts, grades and private notes are never imported.</p>}>
                    <p class="text-sm text-muted">Headings become curriculum steps. Paragraphs and fenced code become text/code blocks; other Markdown formatting remains plain text, and images are not uploaded. The first heading becomes the guide title and a step. This preview lists step titles, not the imported content.</p>
                  </Show>
                  <Show when={row().response.warnings.length > 0}><div class="rounded-control border border-line bg-warning-soft p-3"><p class="font-medium text-warning">Import warnings</p><ul class="mt-2 list-disc space-y-1 pl-5 text-sm"><For each={row().response.warnings}>{(warning) => <li class="break-words">{warning}</li>}</For></ul></div></Show>
                  <p class="text-xs text-muted">Preview valid until {new Date(row().response.expiresAt).toLocaleTimeString()}. Import creates a new private guide.</p>
                  <Show when={uncertain()}><p class="text-sm text-muted">The previous import could have succeeded. Check your library before starting another import. Retrying uses the same operation ID, but the server may have already consumed the preview.</p><a class="ui-button w-full" data-variant="secondary" href={learningLibraryPath()}>Check guide library</a></Show>
                  <Button class="w-full" disabled={Boolean(pending()) || !outline().valid || row().response.guidePreview.nodeCount === 0 || row().response.guidePreview.nodeCount !== outline().rows.length} onClick={() => void commit()}>{pending() === "commit" ? "Importing…" : uncertain() ? "Retry same import" : "Create guide"}</Button>
                  <Button class="w-full" variant="secondary" disabled={Boolean(pending()) || uncertain()} onClick={() => { setStage("source"); setError(undefined); }}>Edit source</Button>
                </aside>
              </div>}
            </Show>
          }>
            <div class="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)] lg:items-start">
              <section class="import-surface space-y-5">
                <h2 class="text-xl font-semibold">Import source</h2>
                <fieldset disabled={Boolean(pending())} class="grid min-w-0 gap-2 border-0 p-0 sm:grid-cols-2">
                  <legend class="mb-3 text-sm font-medium">Source format</legend>
                  <For each={["markdown", "json"] as const}>{(item) => <label class="import-format" data-selected={format() === item}><input type="radio" name="format" checked={format() === item} onChange={() => changeSource(content(), item)} /><span><strong class="block">{item === "markdown" ? "Markdown document" : "Portable JSON"}</strong><small class="text-muted">{item === "markdown" ? "Headings, text and code" : "Structured guide v1"}</small></span></label>}</For>
                </fieldset>
                <label class="block space-y-2"><span class="text-sm font-medium">Upload a source file</span><input type="file" accept=".md,.markdown,.txt,.json" class="block w-full text-sm text-muted file:mr-3 file:rounded-control file:border file:border-line file:bg-surface-muted file:px-3 file:py-2 file:text-ink" disabled={Boolean(pending())} onChange={(event) => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; if (file) void readFile(file); }} /></label>
                <Show when={fileName()}><p class="text-xs text-muted break-words">Loaded {fileName()}</p></Show>
                <label class="block space-y-2"><span class="text-sm font-medium">Or paste your source</span><textarea class="ui-field min-h-[20rem] w-full resize-y font-mono text-sm leading-relaxed" value={content()} disabled={Boolean(pending())} placeholder={format() === "markdown" ? example : '{ "schemaVersion": 1, "title": "My guide", "nodes": [] }'} onInput={(event) => changeSource(event.currentTarget.value)} /></label>
                <div class="flex flex-wrap justify-between gap-2 text-xs text-muted"><span>{content().length.toLocaleString()} characters</span><span>Maximum 8,388,608 characters</span></div>
                <div class="flex flex-wrap justify-between gap-2 border-t border-line pt-4"><a href={learningLibraryPath()} class="ui-button" data-variant="ghost">Cancel</a><Button disabled={!canPreview()} onClick={() => void runPreview()}>{pending() === "file" ? "Reading file…" : pending() === "preview" ? "Validating…" : "Review import →"}</Button></div>
              </section>
              <aside class="import-surface space-y-4">
                <h2 class="font-semibold">What will be imported?</h2>
                <Show when={format() === "markdown"} fallback={<p class="text-sm text-muted">Use a valid Practice portable JSON v1 file. The server validates the structure and supported blocks. Authored assessments and supported curriculum blocks are portable. Personal progress, attempts, grades, notes and image assets are not transferred.</p>}>
                  <p class="text-sm text-muted">Markdown headings define the curriculum, while paragraphs and fenced code become editable text/code blocks. Headings inside code fences are ignored. Other Markdown formatting stays as plain text; external images and embeds are not imported as media. The preview displays the outline only.</p>
                  <pre class="study-code max-h-64 overflow-auto whitespace-pre-wrap p-3 text-xs leading-relaxed">{example}</pre>
                  <Button variant="secondary" disabled={Boolean(pending()) || content().trim().length > 0} onClick={() => changeSource(example)}>Use example</Button>
                </Show>
                <div class="space-y-2 border-t border-line pt-3">
                  <p class="text-sm font-medium">Copy a sample</p>
                  <p class="text-xs text-muted">{format() === "markdown" ? "This sample is headings only. Paragraphs and fenced code in your own document become text and code blocks." : "Complete portable JSON v1 sample with text, code, checklist, link, problem reference, and nested steps. Images are not transferred."}</p>
                  <Button variant="secondary" disabled={Boolean(pending())} onClick={() => void copyExample()}>Copy {format() === "markdown" ? "Markdown" : "JSON"} example</Button>
                  <p aria-live="polite" role="status" class="text-xs text-muted">{copyMessage()}</p>
                </div>
                <p class="text-xs text-muted">The server permits two active previews at a time. Reuse an unchanged preview to avoid unnecessary requests. Unused previews expire after one hour.</p>
              </aside>
            </div>
          </Show>
        </div>
      </AppPageContainer>
    </LearningFeatureGate>
  );
}
