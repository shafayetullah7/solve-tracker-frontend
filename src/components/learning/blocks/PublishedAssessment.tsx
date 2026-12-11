import { For, Show } from "solid-js";
import { ReadingMarkup } from "./ReadingMarkup";

function stringValue(value: unknown) {
  return typeof value === "string" ? value : "";
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {};
}

/** Read-only questions of a published assessment; answers and grading stay private. */
export function PublishedAssessment(props: { payload: Record<string, unknown> }) {
  const questions = () => Array.isArray(props.payload.questions) ? props.payload.questions.map(record) : [];
  return (
    <section class="study-activity space-y-4">
      <p class="text-xs font-semibold uppercase tracking-widest text-muted">Knowledge check</p>
      <h3 class="text-lg font-semibold">{stringValue(props.payload.title) || "Knowledge check"}</h3>
      <Show when={props.payload.available !== false && questions().length > 0} fallback={
        <p class="text-sm text-muted">These practice questions aren’t available yet.</p>
      }>
        <p class="text-sm text-muted">Think through each question; answers aren’t shown here.</p>
      </Show>
      <ol class="list-decimal space-y-4 pl-5">
        <For each={questions()}>{(question) => {
          const prompt = record(question.prompt);
          const options = Array.isArray(prompt.options) ? prompt.options.map((option) => stringValue(record(option).label)) : [];
          return (
            <li>
              <ReadingMarkup body={stringValue(prompt.stem)} />
              <Show when={options.length > 0}>
                <ul class="list-disc pl-5"><For each={options}>{(option) => <li>{option}</li>}</For></ul>
              </Show>
              <Show when={question.kind === "true_false"}><p>True or false</p></Show>
              <Show when={typeof prompt.unit === "string" && prompt.unit}><p class="text-sm text-muted">Answer in {stringValue(prompt.unit)}</p></Show>
            </li>
          );
        }}</For>
      </ol>
    </section>
  );
}
