import { Show } from "solid-js";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";

export type ServerContentSnapshot = {
  revision: string;
  blockCount: number;
  changedSinceEditorLoad: boolean;
};

export type ContentRecoveryPanelProps = {
  busy: boolean;
  checking: boolean;
  snapshot?: ServerContentSnapshot;
  error?: string;
  onCheck: () => void;
  onReload: () => void;
};

/** The action that discards local changes must ask for confirmation upstream. */
export function ContentRecoveryPanel(props: ContentRecoveryPanelProps) {
  return (
    <section class="mt-4 space-y-3 rounded-panel border border-line bg-surface p-4" aria-label="Content recovery">
      <h2 class="font-semibold">Recover your work</h2>
      <p class="text-sm text-muted">
        Your unsaved draft remains in this editor. Copy it using the button above before discarding anything.
        Checking the server does not replace your draft.
      </p>
      <div class="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={props.busy} onClick={props.onCheck}>
          {props.checking ? "Checking…" : "Check server version"}
        </Button>
        <Button variant="secondary" disabled={props.busy} onClick={props.onReload}>
          Reload server content (discard draft)
        </Button>
      </div>
      <Show when={props.snapshot}>{(snapshot) =>
        <p class="text-sm text-muted" role="status">
          The server has revision {snapshot().revision} with {snapshot().blockCount} blocks.
          {snapshot().changedSinceEditorLoad
            ? " This is a different revision from the one you started editing."
            : " The revision has not changed since you opened this editor."}
        </p>
      }</Show>
      <Show when={props.error}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
    </section>
  );
}
