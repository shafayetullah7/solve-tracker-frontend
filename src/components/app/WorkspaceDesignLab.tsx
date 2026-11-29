import { createSignal, For, Show } from "solid-js";
import { Button } from "../ui/Button";
import { Badge } from "../ui/Badge";
import { Panel } from "../ui/Panel";
import { FormAlert } from "../ui/FormAlert";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ProgressBar } from "../ui/ProgressBar";
import { LoadingPlaceholder } from "../ui/LoadingPlaceholder";
import { AppPageContainer } from "./AppPageContainer";

const colors = ["canvas", "surface", "surface-muted", "line", "ink", "muted", "brand", "brand-soft", "success", "warning", "danger"] as const;
const variants = ["primary", "secondary", "ghost", "danger"] as const;
const states = ["ready", "loading", "empty", "error"] as const;
const tones = ["neutral", "brand", "success", "warning", "danger"] as const;

/** Fictional data only. Mounted by the shell exclusively in development. */
export function WorkspaceDesignLab() {
  const [state, setState] = createSignal<(typeof states)[number]>("ready");
  const [notice, setNotice] = createSignal("");
  const [progress, setProgress] = createSignal(35);
  const [dialogOpen, setDialogOpen] = createSignal(false);
  const [pressed, setPressed] = createSignal(false);
  return (
    <AppPageContainer layout="wide">
      <div class="space-y-10">
        <header>
          <p class="text-xs font-semibold uppercase tracking-widest text-brand">Development only</p>
          <h1 class="mt-2 text-3xl font-semibold tracking-tight">Workspace design lab</h1>
          <p class="mt-2 text-muted">Inspect reusable components, contrast and interaction states. Use the shell appearance selector to test each theme.</p>
        </header>
        <section aria-labelledby="lab-color" class="space-y-4">
          <h2 id="lab-color" class="text-xl font-semibold">Semantic color tokens</h2>
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <For each={colors}>{(color) => (
              <div class="min-w-0 overflow-hidden rounded-panel border border-line bg-surface">
                <div class="h-14 border-b border-line" style={{ "background-color": `var(--color-${color})` }} />
                <p class="break-words p-3 text-sm">{color}</p>
              </div>
            )}</For>
          </div>
        </section>
        <section aria-labelledby="lab-type" class="space-y-3">
          <h2 id="lab-type" class="text-xl font-semibold">Typography</h2>
          <div class="space-y-3 rounded-panel border border-line bg-surface p-5">
            <p class="text-4xl font-semibold tracking-tight">Learn with purpose.</p>
            <p class="text-page font-semibold tracking-tight">Page heading</p>
            <p class="text-section font-semibold">Section heading</p>
            <p class="text-body">Body text for longer explanations and learning materials.</p>
            <p class="text-sm text-muted">Metadata · 24 required steps</p>
            <pre class="overflow-x-auto rounded-control bg-surface-muted p-3 text-sm"><code>let mut progress = 35;</code></pre>
          </div>
        </section>
        <section aria-labelledby="lab-controls" class="space-y-4">
          <h2 id="lab-controls" class="text-xl font-semibold">Controls and feedback</h2>
          <div class="space-y-5 rounded-panel border border-line bg-surface p-5">
            <div class="flex flex-wrap gap-2">
              <For each={variants}>{(variant) => <Button variant={variant} onClick={() => setNotice(variant + " selected")}>{variant}</Button>}</For>
              <Button disabled>Disabled</Button>
              <Button variant="secondary" aria-pressed={pressed()} onClick={() => setPressed(!pressed())}>Toggle selection</Button>
              <Button variant="secondary" aria-busy={true} disabled>Saving…</Button>
            </div>
            <p class="min-h-6 text-sm text-muted" role="status">{notice()}</p>
            <label class="block max-w-sm space-y-2">
              <span class="text-label font-medium">Example text field</span>
              <input class="ui-field" placeholder="Type something…" />
            </label>
            <label class="block max-w-sm space-y-2">
              <span class="text-label font-medium">Invalid field</span>
              <input class="ui-field" aria-invalid="true" aria-describedby="lab-field-error" />
              <span id="lab-field-error" class="text-sm text-danger">This field is required.</span>
            </label>
            <label class="block max-w-sm space-y-2">
              <span class="text-label font-medium">Disabled field</span>
              <input class="ui-field" disabled value="Read-only example" />
            </label>
            <label class="block max-w-sm space-y-2">
              <span class="text-label">Progress: {progress()}%</span>
              <input type="range" min="0" max="100" value={progress()} onInput={(event) => setProgress(Number(event.currentTarget.value))} class="w-full accent-brand" />
              <ProgressBar value={progress()} label="Example progress" />
            </label>
          </div>
        </section>
        <section aria-labelledby="lab-surfaces" class="space-y-4">
          <h2 id="lab-surfaces" class="text-xl font-semibold">Surfaces, status and dialogs</h2>
          <Panel title="Guide summary" description="A shared panel with a heading, secondary action and semantic statuses." actions={<Button variant="secondary" onClick={() => setDialogOpen(true)}>Open dialog</Button>}>
            <div class="flex flex-wrap gap-2">
              <For each={tones}>{(tone) => <Badge tone={tone}>{tone}</Badge>}</For>
            </div>
            <p class="mt-4 text-sm text-muted">Use status labels alongside color, and reserve prominent messages for important feedback.</p>
          </Panel>
          <ConfirmDialog open={dialogOpen()} titleId="lab-confirm-title" title="Confirm example action?" description="This is a fictional demonstration. No guide or account data will change." confirmLabel="Confirm" onCancel={() => setDialogOpen(false)} onConfirm={() => { setDialogOpen(false); setNotice("Example action confirmed"); }} />
        </section>
        <section aria-labelledby="lab-states" class="space-y-4">
          <h2 id="lab-states" class="text-xl font-semibold">Content states</h2>
          <div class="flex flex-wrap gap-2">
            <For each={states}>{(item) => <Button variant={state() === item ? "primary" : "secondary"} aria-pressed={state() === item} onClick={() => setState(item)}>{item}</Button>}</For>
          </div>
          <div class="min-h-44 rounded-panel border border-line bg-surface p-5">
            <Show when={state() === "ready"}><p class="font-semibold">Embedded systems foundations</p><p class="mt-2 text-sm text-muted">Sample guide · fictional data</p><div class="mt-5"><ProgressBar value={35} label="Sample guide progress" /></div></Show>
            <Show when={state() === "loading"}><LoadingPlaceholder variant="block" /></Show>
            <Show when={state() === "empty"}><h3 class="font-semibold">Nothing here yet</h3><p class="mt-2 text-sm text-muted">An empty collection should explain the next useful action.</p></Show>
            <Show when={state() === "error"}><FormAlert variant="error" prominent>Could not load this example.</FormAlert><Button variant="secondary" class="mt-4" onClick={() => setState("ready")}>Try again</Button></Show>
          </div>
        </section>
      </div>
    </AppPageContainer>
  );
}
