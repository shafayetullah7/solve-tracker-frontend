import { createUniqueId } from "solid-js";
import { ReadingMarkup } from "./ReadingMarkup";

export type CalloutTone = "note" | "tip" | "warning";
export type CalloutPayload = { tone: CalloutTone; title: string; body: string };

const labels: Record<CalloutTone, string> = {
  note: "Note",
  tip: "Tip",
  warning: "Warning",
};

// A second, non-colour cue (the explicit tone label) is always visible.
const toneBorders: Record<CalloutTone, string> = {
  note: "border-l-sky-500",
  tip: "border-l-emerald-500",
  warning: "border-l-amber-500",
};

/** Semantic reading block. The body is rendered as safe text/Markdown, not HTML. */
export function CalloutBlock(props: { payload: CalloutPayload }) {
  const titleId = createUniqueId();
  const toneId = createUniqueId();
  return (
    <section
      class={`min-w-0 space-y-3 rounded-panel border border-l-4 border-line bg-surface-raised px-4 py-4 ${toneBorders[props.payload.tone]}`}
      data-callout-tone={props.payload.tone}
      aria-labelledby={`${toneId} ${titleId}`}
    >
      <header class="space-y-1">
        <p id={toneId} class="text-xs font-semibold uppercase tracking-wider text-muted">{labels[props.payload.tone]}</p>
        <h3 id={titleId} class="text-base font-semibold text-ink">{props.payload.title}</h3>
      </header>
      <ReadingMarkup body={props.payload.body} />
    </section>
  );
}
