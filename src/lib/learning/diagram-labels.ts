/** Wrap visual node text to at most three centered lines.
 * The accessible node/edge listing retains the full authored label.
 */
export function diagramLabelLines(label: string, shape: "box" | "decision" | "terminal"): string[] {
  const limit = shape === "decision" ? 12 : 20;
  let remaining = label.trim().replace(/\s+/g, " ");
  const lines: string[] = [];
  while (remaining && lines.length < 3) {
    if (remaining.length <= limit) {
      lines.push(remaining);
      break;
    }
    const space = remaining.lastIndexOf(" ", limit);
    const cut = space >= Math.floor(limit / 2) ? space : limit;
    lines.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trimStart();
    if (lines.length === 3 && remaining) {
      lines[2] = lines[2]!.slice(0, limit - 1).trimEnd() + "…";
    }
  }
  return lines;
}
