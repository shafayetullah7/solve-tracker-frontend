import type { ParentProps } from "solid-js";

export type WorkspaceLayout = "standard" | "wide" | "reading" | "full";

/** Select a layout according to the task, not the route depth. */
export function AppPageContainer(props: ParentProps<{ layout?: WorkspaceLayout; class?: string }>) {
  return (
    <div
      class={["workspace-page min-w-0", props.class]}
      data-layout={props.layout ?? "standard"}
    >
      {props.children}
    </div>
  );
}
