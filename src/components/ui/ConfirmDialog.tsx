import { createEffect, createUniqueId } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Button } from "./Button";

export type ConfirmDialogProps = {
  open: boolean;
  titleId?: string;
  title: string;
  description?: string;
  confirmLabel: string;
  cancelLabel?: string;
  /** When true, the cancel action uses primary styling (safe default). */
  emphasizeCancel?: boolean;
  confirmTone?: "default" | "danger";
  pending?: boolean;
  pendingLabel?: string;
  /** Keeps the confirm action disabled, e.g. until a typed confirmation matches. */
  confirmDisabled?: boolean;
  /** Extra content between the description and the actions. */
  children?: JSX.Element;
  onConfirm: () => void;
  onCancel: () => void;
};

export function ConfirmDialog(props: ConfirmDialogProps) {
  let dialogRef: HTMLDialogElement | undefined;
  const generatedId = createUniqueId();
  const titleId = () => props.titleId ?? `confirm-dialog-${generatedId}`;

  createEffect(
    () => props.open,
    (open) => {
      const dialog = dialogRef;
      if (!dialog) return;
      if (open && !dialog.open) {
        dialog.showModal();
        dialog.querySelector<HTMLElement>("[data-variant]")?.focus();
      }
      else if (!open && dialog.open) dialog.close();
    },
  );

  const confirmVariant = () => {
    if (props.emphasizeCancel) return "secondary" as const;
    return props.confirmTone === "danger" ? "danger" : "primary";
  };

  const cancelVariant = () => (props.emphasizeCancel ? "primary" : "secondary");

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId()}
      aria-describedby={props.description ? `${titleId()}-description` : undefined}
      aria-busy={props.pending ? "true" : undefined}
      class="ui-dialog ui-dialog-md z-50 w-full rounded-panel border border-line bg-surface p-6 shadow-panel backdrop:bg-ink/55"
      onCancel={(event) => {
        event.preventDefault();
        if (props.pending) return;
        props.onCancel();
      }}
      onClose={() => {
        if (!props.open || props.pending) return;
        props.onCancel();
      }}
    >
      <h2 id={titleId()} class="ui-dialog-title text-section font-semibold tracking-tight">
        {props.title}
      </h2>
      {props.description ? <p id={`${titleId()}-description`} class="ui-dialog-description mt-2 text-label text-muted">{props.description}</p> : null}
      {props.children}
      <div class="ui-dialog-actions mt-6 flex flex-wrap justify-end gap-3">
        <Button
          variant={cancelVariant()}
          autofocus
          disabled={props.pending}
          onClick={() => props.onCancel()}
        >
          {props.cancelLabel ?? "Cancel"}
        </Button>
        <Button
          variant={confirmVariant()}
          disabled={props.pending || props.confirmDisabled}
          aria-busy={props.pending}
          onClick={() => props.onConfirm()}
        >
          {props.pending && props.pendingLabel ? props.pendingLabel : props.confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}