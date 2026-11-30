/** Limit visual node text to three centered lines, retaining full source in the text alternative. */
export function diagramLabelLines(label: string, shape: "box" | "decision" | "terminal"): string[] {
  const limit = shape === "decision" ? 12 : 20;
  const words = label.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  for (const word of words) {
    if (!lines.length) lines.push("");
    let rest = word;
    while (rest) {
      let current = lines.length - 1;
      const prefix = lines[current] ? " " : "";
      const space = limit - lines[current]!.length - prefix.length;
      if (rest.length <= space) {
        lines[current] += prefix + rest;
        break;
      }
      if (lines[current] && lines.length < 3) {
        lines.push("");
        continue;
      }
      // Split a long unbroken token rather than overflowing the visual shape.
      const count = Math.max(1, limit - lines[current]!.length - prefix.length);
      lines[current] += prefix + rest.slice(0, count);
      rest = rest.slice(count);
      if (!rest) break;
      if (lines.length === 3) return truncate(lines);
      lines.push("");
    }
    if (lines.length === 3 && word !== words[words.length - 1]) return truncate(lines);
  }
  return lines;
}
function truncate(lines: string[]): string[] {
  const last = lines.length - 1;
  lines[last] = lines[last]!.slice(0, -1) + "…";
  return lines;
}
