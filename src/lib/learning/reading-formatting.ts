/**
 * In-place Markdown transformations for the accessible plain-text editor.
 * No HTML or DOM mutation: editing always happens to the existing text source.
 */
export type ReadingFormat =
  | "bold"
  | "italic"
  | "inline-code"
  | "heading"
  | "bullet"
  | "quote"
  | "link";

export type FormattingResult = {
  text: string;
  selectionStart: number;
  selectionEnd: number;
};

function boundedIndex(index: number, max: number): number {
  return Math.min(Math.max(0, Math.floor(index)), max);
}

function replacement(
  source: string, start: number, end: number, content: string,
  selectStart: number, selectEnd: number,
): FormattingResult {
  return {
    text: source.slice(0, start) + content + source.slice(end),
    selectionStart: start + selectStart,
    selectionEnd: start + selectEnd,
  };
}

/**
 * Preserve all source outside the selected region. Return a new selection so
 * authors can replace the placeholder or continue typing without extra clicks.
 */
export function applyReadingFormat(
  source: string, selectionStart: number, selectionEnd: number, format: ReadingFormat,
): FormattingResult {
  const first = boundedIndex(Math.min(selectionStart, selectionEnd), source.length);
  const last = boundedIndex(Math.max(selectionStart, selectionEnd), source.length);
  const selected = source.slice(first, last);

  if (format === "heading") {
    const lineStart = source.lastIndexOf("\n", first - 1) + 1;
    const lineEndIndex = source.indexOf("\n", first);
    const lineEnd = lineEndIndex < 0 ? source.length : lineEndIndex;
    const line = source.slice(lineStart, lineEnd);
    const prior = /^( {0,3})#{1,6}\s+/.exec(line);
    const removed = prior?.[0].length ?? 0;
    const prefix = (prior?.[1] ?? "") + "## ";
    const nextLine = prefix + line.slice(removed);
    const selectedStart = lineStart + prefix.length;
    const selectedEnd = lineStart + nextLine.length;
    return replacement(source, lineStart, lineEnd, nextLine,
      selectedStart - lineStart, selectedEnd - lineStart);
  }

  if (format === "bullet" || format === "quote") {
    const start = source.lastIndexOf("\n", first - 1) + 1;
    const effectiveLast = last > first && source[last - 1] === "\n" ? last - 1 : last;
    const lineEndIndex = source.indexOf("\n", effectiveLast);
    const end = lineEndIndex < 0 ? source.length : lineEndIndex;
    const original = source.slice(start, end);
    const prefix = format === "bullet" ? "- " : "> ";
    const next = original ? original.split("\n").map((line) => prefix + line).join("\n")
      : prefix + (format === "bullet" ? "Item" : "Quote");
    if (!original) {
      return replacement(source, start, end, next, prefix.length, next.length);
    }
    return replacement(source, start, end, next, 0, next.length);
  }

  if (format === "link") {
    const label = selected || "link text";
    const suffix = "(https://example.com)";
    return replacement(source, first, last, "[" + label + "]" + suffix,
      1, label.length + 1);
  }

  const pair = format === "bold" ? "**" : format === "italic" ? "*" : "\x60";
  const placeholder = format === "bold" ? "bold text"
    : format === "italic" ? "emphasized text" : "inline code";
  const body = selected || placeholder;
  return replacement(source, first, last, pair + body + pair,
    pair.length, pair.length + body.length);
}
