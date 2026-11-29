import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

export type WorkspacePageHeaderProps = {
  title: string;
  eyebrow?: string;
  description?: string;
  actions?: JSX.Element;
  metadata?: JSX.Element;
  class?: string;
};

/** Page identity and primary actions. Do not use for nested sections or focused readers. */
export function WorkspacePageHeader(props: WorkspacePageHeaderProps) {
  return (
    <header class={["workspace-page-header", props.class]}>
      <div class="workspace-page-heading min-w-0">
        <Show when={props.eyebrow}><p class="workspace-page-eyebrow">{props.eyebrow}</p></Show>
        <h1 class="workspace-page-title">{props.title}</h1>
        <Show when={props.description}><p class="workspace-page-description">{props.description}</p></Show>
        <Show when={props.metadata}><div class="workspace-page-meta">{props.metadata}</div></Show>
      </div>
      <Show when={props.actions}><div class="workspace-page-actions">{props.actions}</div></Show>
    </header>
  );
}
