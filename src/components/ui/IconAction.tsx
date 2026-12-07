import type { ParentProps } from "solid-js";

export type IconActionProps = ParentProps<{
  label: string;
  onClick: (event: MouseEvent) => void;
  class?: string;
  disabled?: boolean;
  title?: string;
  "aria-controls"?: string;
  "aria-expanded"?: boolean;
  "aria-pressed"?: boolean;
}>;

/** Compact action with a full touch target and an accessible, discoverable name. */
export function IconAction(props: IconActionProps) {
  return (
    <button
      type="button"
      class={[
        "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-control text-muted transition-colors duration-150 hover:bg-surface-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none",
        props.class,
      ]}
      aria-label={props.label}
      title={props.title ?? props.label}
      aria-controls={props["aria-controls"]}
      aria-expanded={props["aria-expanded"] === undefined ? undefined : props["aria-expanded"] ? "true" : "false"}
      aria-pressed={props["aria-pressed"] === undefined ? undefined : props["aria-pressed"] ? "true" : "false"}
      disabled={props.disabled}
      onClick={(event) => props.onClick(event)}
    >
      {props.children}
    </button>
  );
}
