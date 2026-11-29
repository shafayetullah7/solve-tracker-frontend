/**
 * A bounded, deliberately limited Markdown reading model.
 *
 * Source remains ordinary text in the existing learning text block; formatting
 * is converted into typed tokens and then rendered as Solid elements, never HTML.
 * Unsupported Markdown stays visible as text. No network requests, HTML parsing,
 * HTML injection, arbitrary media or unsafe links.
 */
const TICK = String.fromCharCode(96);

export type RichInline =
  | { kind: "text" | "strong" | "em" | "code"; text: string }
  | { kind: "link"; text: string; href: string };

export type RichReadingNode =
  | { kind: "paragraph" | "heading" | "quote"; inline: RichInline[]; level?: number }
  | { kind: "unordered" | "ordered"; items: RichInline[][] }
  | { kind: "code"; body: string; language: string }
  | { kind: "table"; headers: RichInline[][]; rows: RichInline[][][] }
  | { kind: "rule" };

function safeHref(raw: string): string | undefined {
  try {
    const url = new URL(raw);
    if ((url.protocol !== "https:" && url.protocol !== "http:") ||
      !url.hostname || url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function parseRichInline(source: string): RichInline[] {
  const result: RichInline[] = [];
  let index = 0;
  let plain = "";
  const flush = () => {
    if (plain) result.push({ kind: "text", text: plain });
    plain = "";
  };
  while (index < source.length) {
    const char = source[index]!;
    if (char === TICK) {
      const end = source.indexOf(TICK, index + 1);
      if (end > index + 1 && !source.slice(index + 1, end).includes("\n")) {
        flush();
        result.push({ kind: "code", text: source.slice(index + 1, end) });
        index = end + 1;
        continue;
      }
    }
    if (char === "[") {
      const close = source.indexOf("]", index + 1);
      if (close > index + 1 && close - index < 202 && source[close + 1] === "(") {
        const end = source.indexOf(")", close + 2);
        if (end > close + 2 && end - close <= 2051) {
          const raw = source.slice(close + 2, end);
          const href = raw.includes(" ") || raw.includes("\n") ? undefined : safeHref(raw);
          if (href) {
            flush();
            result.push({ kind: "link", text: source.slice(index + 1, close), href });
            index = end + 1;
            continue;
          }
        }
      }
    }
    const strong = source.startsWith("**", index) || source.startsWith("__", index);
    const delimiter = strong ? source.slice(index, index + 2)
      : char === "*" || char === "_" ? char : undefined;
    if (delimiter) {
      const start = index + delimiter.length;
      const end = source.indexOf(delimiter, start);
      const wordUnderscore = delimiter === "_" &&
        /[a-zA-Z0-9]/.test(source[index - 1] ?? "") &&
        /[a-zA-Z0-9]/.test(source[index + 1] ?? "");
      if (!wordUnderscore && end > start && !source.slice(start, end).includes("\n")) {
        flush();
        result.push({ kind: strong ? "strong" : "em", text: source.slice(start, end) });
        index = end + delimiter.length;
        continue;
      }
    }
    plain += char;
    index++;
  }
  flush();
  return result;
}

function fenceAt(line: string): { marker: string; count: number; language: string } | undefined {
  const indent = line.match(/^ */)?.[0].length ?? 0;
  if (indent > 3) return undefined;
  const rest = line.slice(indent);
  const marker = rest[0];
  if (marker !== TICK && marker !== "~") return undefined;
  let count = 0;
  while (rest[count] === marker) count++;
  if (count < 3) return undefined;
  return { marker, count, language: rest.slice(count).trim() };
}

function headingAt(line: string): { level: number; value: string } | undefined {
  const m = /^ {0,3}(#{1,6})\s+(.+?)\s*$/.exec(line);
  return m ? { level: m[1]!.length, value: m[2]! } : undefined;
}

function listAt(line: string): { kind: "unordered" | "ordered"; value: string } | undefined {
  const bullet = /^ {0,3}[-+*]\s+(.+)$/.exec(line);
  if (bullet) return { kind: "unordered", value: bullet[1]! };
  const ordinal = /^ {0,3}\d{1,5}[.)]\s+(.+)$/.exec(line);
  if (ordinal) return { kind: "ordered", value: ordinal[1]! };
  return undefined;
}

function isRule(line: string): boolean {
  return /^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(line);
}

function splitCells(line: string): string[] {
  const source = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  const cells: string[] = [];
  let part = "";
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\" && source[i + 1] === "|") {
      part += "|";
      i++;
    } else if (source[i] === "|") {
      cells.push(part.trim());
      part = "";
    } else {
      part += source[i];
    }
  }
  cells.push(part.trim());
  return cells;
}

function tableAt(lines: string[], index: number): string[] | undefined {
  const header = lines[index];
  const divider = lines[index + 1];
  if (!header?.includes("|") || !divider?.includes("|")) return undefined;
  const heads = splitCells(header);
  const rules = splitCells(divider);
  if (heads.length < 2 || heads.length > 16 || heads.length !== rules.length ||
    !rules.every((cell) => /^:?-{3,}:?$/.test(cell))) return undefined;
  return heads;
}

function startsBlock(lines: string[], index: number): boolean {
  const line = lines[index] ?? "";
  return Boolean(fenceAt(line) || headingAt(line) || listAt(line) ||
    /^ {0,3}>\s?/.test(line) || isRule(line) || tableAt(lines, index));
}

export function parseRichReading(source: string): RichReadingNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const nodes: RichReadingNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) { i++; continue; }
    const fence = fenceAt(line);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length) {
        const closing = fenceAt(lines[i]!);
        if (closing?.marker === fence.marker && closing.count >= fence.count &&
          closing.language === "") { i++; break; }
        body.push(lines[i]!);
        i++;
      }
      nodes.push({ kind: "code", language: fence.language.split(/\s+/)[0] ?? "", body: body.join("\n") });
      continue;
    }
    const heading = headingAt(line);
    if (heading) {
      nodes.push({ kind: "heading", level: heading.level, inline: parseRichInline(heading.value) });
      i++;
      continue;
    }
    if (isRule(line)) { nodes.push({ kind: "rule" }); i++; continue; }
    const headers = tableAt(lines, i);
    if (headers) {
      const rows: RichInline[][][] = [];
      i += 2;
      while (i < lines.length && lines[i]!.includes("|")) {
        const cells = splitCells(lines[i]!);
        if (cells.length !== headers.length) break;
        rows.push(cells.map(parseRichInline));
        i++;
      }
      nodes.push({ kind: "table", headers: headers.map(parseRichInline), rows });
      continue;
    }
    const list = listAt(line);
    if (list) {
      const items: RichInline[][] = [];
      while (i < lines.length && listAt(lines[i]!)?.kind === list.kind) {
        items.push(parseRichInline(listAt(lines[i]!)!.value));
        i++;
      }
      nodes.push({ kind: list.kind, items });
      continue;
    }
    if (/^ {0,3}>\s?/.test(line)) {
      const quotes: string[] = [];
      while (i < lines.length && /^ {0,3}>\s?/.test(lines[i]!)) {
        quotes.push(lines[i]!.replace(/^ {0,3}>\s?/, ""));
        i++;
      }
      nodes.push({ kind: "quote", inline: parseRichInline(quotes.join("\n")) });
      continue;
    }
    const paragraph: string[] = [line];
    i++;
    while (i < lines.length && lines[i]!.trim() && !startsBlock(lines, i)) {
      paragraph.push(lines[i]!);
      i++;
    }
    nodes.push({ kind: "paragraph", inline: parseRichInline(paragraph.join("\n")) });
  }
  return nodes;
}
