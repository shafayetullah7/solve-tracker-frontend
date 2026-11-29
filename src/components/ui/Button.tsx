import type { ParentProps } from "solid-js";
export type ButtonProps = ParentProps<{
  variant?: "primary" | "secondary" | "ghost" | "danger";
  type?: "button" | "submit" | "reset";
  disabled?: boolean;
  onClick?: () => void;
  class?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
  autofocus?: boolean;
  "aria-pressed"?: boolean;
  "aria-busy"?: boolean;
}>;
function buttonClass(extra: string | undefined) {
  return extra ? `ui-button ${extra}` : "ui-button";
}

export function Button(props: ButtonProps) {
  return (
    <button
      class={buttonClass(props.class)}
      data-variant={props.variant ?? "primary"}
      type={props.type ?? "button"}
      disabled={props.disabled}
      aria-label={props["aria-label"]}
      aria-describedby={props["aria-describedby"]}
      autofocus={props.autofocus}
      onClick={() => props.onClick?.()}
      aria-pressed={
        props["aria-pressed"] === undefined
          ? undefined
          : props["aria-pressed"]
            ? "true"
            : "false"
      }
      aria-busy={
        props["aria-busy"] === undefined
          ? undefined
          : props["aria-busy"]
            ? "true"
            : "false"
      }
    >
      {props.children}
    </button>
  );
}
