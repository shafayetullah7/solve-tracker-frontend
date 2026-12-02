import { For } from "solid-js";
import type { ReadingFormat } from "../../../lib/learning/reading-formatting";

const controls: readonly { format: ReadingFormat; label: string; title: string }[] = [
  { format: "bold", label: "Bold", title: "Bold selection" },
  { format: "italic", label: "Italic", title: "Italicize selection" },
  { format: "heading", label: "Heading", title: "Format as a second-level heading" },
  { format: "bullet", label: "Bullets", title: "Make a bulleted list" },
  { format: "quote", label: "Quote", title: "Format as a blockquote" },
  { format: "inline-code", label: "Inline code", title: "Format as inline code" },
  { format: "link", label: "Link", title: "Insert an HTTPS link" },
];

export function ReadingFormatToolbar(props: {
  onFormat: (format: ReadingFormat) => void;
  disabled?: boolean;
}) {
  return (
    <div role="toolbar" aria-label="Reading text formatting" class="flex flex-wrap gap-1">
      <For each={controls}>{(control) => (
        <button
          type="button"
          class="ui-button"
          data-variant="ghost"
          title={control.title}
          disabled={props.disabled}
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => props.onFormat(control.format)}
        >{control.label}</button>
      )}</For>
    </div>
  );
}
