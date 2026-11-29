import { ReadingMarkup } from "./ReadingMarkup";

export type CalloutTone = "note" | "tip" | "warning";
export type CalloutPayload = { tone: CalloutTone; title: string; body: string };

const labels: Record<CalloutTone, string> = {
  note: "Note",
  tip: "Tip",
  warning: "Warning",
};

/** Semantic reading block. The body is rendered as safe text/Markdown, not HTML. */
export function CalloutBlock(props: { payload: CalloutPayload }) {
  return (
    <section
      class="min-w-0 space-y-3 rounded-panel border border-line bg-surface-raised px-4 py-4"
      data-callout-tone={props.payload.tone}
      aria-label={labels[props.payload.tone] + " callout"}
    >
      <header class="space-y-1">
        <p class="text-xs font-semibold uppercase tracking-wider text-muted">{labels[props.payload.tone]}</p>
        <h3 class="text-base font-semibold text-ink">{props.payload.title}</h3>
      </header>
      <ReadingMarkup body={props.payload.body} />
    </section>
  );
}
