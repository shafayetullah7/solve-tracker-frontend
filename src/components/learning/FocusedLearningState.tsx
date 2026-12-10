import { Show } from "solid-js";
import { learningGuidePath } from "../../lib/learning/paths";
import { WorkspaceContentState } from "../app/WorkspaceContentState";
import { Button } from "../ui/Button";
import { LoadingPlaceholder } from "../ui/LoadingPlaceholder";

export function FocusedLearningState(props: {
  mode: "study" | "author";
  guideId: string;
  error?: string;
  onRetry?: () => void;
}) {
  const study = () => props.mode === "study";

  return (
    <div class={study() ? "study-workspace" : "author-workspace"} data-outline="expanded" data-mobile-outline="collapsed" data-inspector="collapsed">
      <header class={study() ? "study-context" : "author-context"}>
        <a class="learning-context-title inline-flex min-h-11 items-center font-semibold hover:text-brand" href={learningGuidePath(props.guideId)}>Guide overview</a>
      </header>
      <aside class={study() ? "study-curriculum" : "author-outline"} aria-hidden="true">
        <Show when={!props.error}><div class="p-4"><LoadingPlaceholder lines={4} /></div></Show>
      </aside>
      <div class={study() ? "study-reader" : "author-editor"}>
        <div class={study() ? "study-article" : "author-document"}>
          <Show when={props.error} fallback={<LoadingPlaceholder variant="block" />}>
            <WorkspaceContentState kind="error" title="Could not open this step" description={props.error}
              actions={props.onRetry && <Button variant="secondary" onClick={props.onRetry}>Try again</Button>} />
          </Show>
        </div>
      </div>
    </div>
  );
}
