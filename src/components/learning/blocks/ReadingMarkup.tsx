import { createMemo, For } from "solid-js";
import { parseRichReading, type RichInline, type RichReadingNode } from "../../../lib/learning/rich-reading";

function InlineText(props: { items: readonly RichInline[] }) {
  return <For each={props.items}>{(item) => {
    switch (item.kind) {
      case "strong": return <strong class="font-semibold">{item.text}</strong>;
      case "em": return <em>{item.text}</em>;
      case "code": return <code class="rounded bg-surface-raised px-1 py-0.5 font-mono text-[0.9em]">{item.text}</code>;
      case "link": return (
        <a class="break-all font-medium text-brand underline underline-offset-2"
          href={item.href} target="_blank" rel="noopener noreferrer">
          {item.text}<span class="sr-only"> (opens in a new tab)</span>
        </a>
      );
      default: return item.text;
    }
  }}</For>;
}

/** Render an immutable parsed node. <For> owns changes to the parsed node list. */
function renderReadingNode(node: RichReadingNode) {
  switch (node.kind) {
    case "heading": {
      const content = <InlineText items={node.inline} />;
      switch (node.level) {
        // The study step already has an H1; Markdown headings are subordinate.
        case 1: return <h2 class="mb-2 mt-6 break-words text-xl font-semibold text-ink">{content}</h2>;
        case 2: return <h3 class="mb-2 mt-5 break-words text-lg font-semibold text-ink">{content}</h3>;
        case 3: return <h4 class="mb-2 mt-4 break-words font-semibold text-ink">{content}</h4>;
        case 4: return <h5 class="mb-2 mt-4 break-words text-sm font-semibold text-ink">{content}</h5>;
        default: return <h6 class="mb-2 mt-3 break-words text-sm font-semibold text-ink">{content}</h6>;
      }
    }
    case "paragraph":
      return <p class="study-prose break-words [overflow-wrap:anywhere] whitespace-pre-line text-ink"><InlineText items={node.inline} /></p>;
    case "quote":
      return (
        <blockquote class="study-prose my-3 break-words whitespace-pre-line border-l-4 border-line px-4 text-muted">
          <InlineText items={node.inline} />
        </blockquote>
      );
    case "unordered":
      return (
        <ul class="study-prose my-3 list-disc space-y-1 break-words pl-6 text-ink">
          <For each={node.items}>{(item) => <li><InlineText items={item} /></li>}</For>
        </ul>
      );
    case "ordered":
      return (
        <ol class="study-prose my-3 list-decimal space-y-1 break-words pl-6 text-ink">
          <For each={node.items}>{(item) => <li><InlineText items={item} /></li>}</For>
        </ol>
      );
    case "code":
      return (
        <div class="study-code min-w-0">
          <div class="border-b border-line px-4 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
            {node.language || "Code"}
          </div>
          <pre class="overflow-x-auto" tabindex="0" aria-label="Code snippet"><code>{node.body}</code></pre>
        </div>
      );
    case "table":
      return (
        <div class="my-4 max-w-full overflow-x-auto rounded-control border border-line" tabindex="0" aria-label="Reading table">
          <table class="w-full min-w-max border-collapse text-left text-sm">
            <thead class="bg-surface-raised">
              <tr><For each={node.headers}>{(header) => (
                <th scope="col" class="border-b border-line px-3 py-2 font-semibold">
                  <InlineText items={header} />
                </th>
              )}</For></tr>
            </thead>
            <tbody>
              <For each={node.rows}>{(row) => (
                <tr class="border-b border-line last:border-0">
                  <For each={row}>{(cell) => (
                    <td class="px-3 py-2 align-top"><InlineText items={cell} /></td>
                  )}</For>
                </tr>
              )}</For>
            </tbody>
          </table>
        </div>
      );
    case "rule":
      return <hr class="my-5 border-line" />;
  }
}

/** Safe, shared reading view for both saved study content and unsaved drafts. */
export function ReadingMarkup(props: { body: string }) {
  const nodes = createMemo(() => parseRichReading(props.body));
  return <div class="min-w-0 space-y-3" data-reading-format="markdown-subset">
    <For each={nodes()}>{(node) => renderReadingNode(node)}</For>
  </div>;
}
