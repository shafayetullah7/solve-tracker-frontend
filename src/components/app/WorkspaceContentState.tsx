import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

type WorkspaceContentStateProps = {
  title: string;
  description?: string;
  kind?: "empty" | "error";
  icon?: JSX.Element;
  actions?: JSX.Element;
  inset?: boolean;
};

/** An explicit empty or failure state. Callers decide which actions are valid. */
export function WorkspaceContentState(props: WorkspaceContentStateProps) {
  return (
    <div class="workspace-content-state" data-kind={props.kind ?? "empty"} data-inset={props.inset ? "true" : "false"}>
      <Show when={props.icon}><div class="workspace-state-icon" aria-hidden="true">{props.icon}</div></Show>
      <div class="workspace-state-copy" role={props.kind === "error" ? "alert" : undefined}>
        <p class="workspace-state-title">{props.title}</p>
        <Show when={props.description}><p class="workspace-state-description">{props.description}</p></Show>
      </div>
      <Show when={props.actions}><div class="workspace-state-actions">{props.actions}</div></Show>
    </div>
  );
}
