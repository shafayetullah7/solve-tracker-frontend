import { createUniqueId, For, Show } from "solid-js";
import { safeLearningExternalHref } from "../../../lib/learning/safe-external-url";

export function LearningOutlineBody(props: { goal: string; milestones: string[]; resources: string[] }) {
  const headingId = createUniqueId();
  return (
    <div class="space-y-5">
      <p class="whitespace-pre-wrap break-words text-muted">{props.goal}</p>
      <section aria-labelledby={`${headingId}-milestones`}>
        <h2 class="text-section font-semibold" id={`${headingId}-milestones`}>Milestones</h2>
        <ol class="mt-2 list-decimal space-y-2 pl-6">
          <For each={props.milestones}>{(milestone) => <li class="break-words">{milestone}</li>}</For>
        </ol>
      </section>
      <Show when={props.resources.length}>
        <section aria-labelledby={`${headingId}-resources`}>
          <h2 class="text-section font-semibold" id={`${headingId}-resources`}>Resources</h2>
          <ul class="mt-2 space-y-2">
            <For each={props.resources}>
              {(resource) => <Show when={safeLearningExternalHref(resource)}>
                {(href) => <li><a class="break-all text-brand underline" href={href()} rel="noopener noreferrer" target="_blank">
                  {resource}<span class="sr-only"> (opens in a new tab)</span>
                </a></li>}
              </Show>}
            </For>
          </ul>
        </section>
      </Show>
    </div>
  );
}
