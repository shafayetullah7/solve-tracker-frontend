import { For } from "solid-js";
import type { ReadingFormat } from "../../../lib/learning/reading-formatting";

/** Keep text formatting as native buttons: these commands modify the draft. */
const controls: readonly { format: ReadingFormat; label: string; symbol: string; title: string }[] = [
  { format: "bold", label: "Bold", symbol: "B", title: "Bold selection" },
  { format: "italic", label: "Italic", symbol: "I", title: "Italicize selection" },
  { format: "heading", label: "Heading", symbol: "H2", title: "Format as a second-level heading" },
  { format: "bullet", label: "Bullets", symbol: "≡", title: "Make a bulleted list" },
  { format: "quote", label: "Quote", symbol: "❝", title: "Format as a blockquote" },
  { format: "inline-code", label: "Inline code", symbol: "</>", title: "Format as inline code" },
  { format: "link", label: "Link", symbol: "↗", title: "Insert an HTTPS link" },
];

export function ReadingFormatToolbar(props: {
  onFormat: (format: ReadingFormat) => void;
  disabled?: boolean;
}) {
  return (
    <div role="toolbar" aria-label="Reading text formatting" class="flex flex-wrap items-center gap-1 rounded-control border border-line-soft bg-surface-muted/40 p-1">
      <For each={controls}>{(control, index) => (
        <>
          {(index() === 2 || index() === 5) && <span class="mx-0.5 h-5 w-px bg-line" aria-hidden="true" />}
          <button
            type="button"
            class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control px-2 text-sm font-semibold text-ink transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
            aria-label={control.title}
            title={control.title}
            disabled={props.disabled}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => props.onFormat(control.format)}
          >
            <span aria-hidden="true" class={control.format === "italic" ? "italic" : undefined}>{control.symbol}</span>
          </button>
        </>
      )}</For>
    </div>
  );
}
