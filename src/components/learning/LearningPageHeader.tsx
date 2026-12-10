import type { JSX } from "@solidjs/web";
import { WorkspacePageHeader, type WorkspacePageHeaderProps } from "../app/WorkspacePageHeader";

export function LearningPageHeader(props: WorkspacePageHeaderProps & {
  backHref: string;
  backLabel: string;
  onBack?: (event: MouseEvent) => void;
  children?: JSX.Element;
}) {
  return (
    <div class={[props.class, "space-y-4"]}>
      <a class="inline-flex min-h-11 items-center text-sm font-medium text-brand underline-offset-4 hover:underline"
        href={props.backHref} onClick={(event) => props.onBack?.(event)}>
        <span aria-hidden="true" class="mr-2">←</span>{props.backLabel}
      </a>
      <WorkspacePageHeader title={props.title} eyebrow={props.eyebrow} description={props.description}
        metadata={props.metadata} actions={props.actions} />
      {props.children}
    </div>
  );
}
