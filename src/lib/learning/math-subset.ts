/**
 * Deliberately limited TeX -> MathML AST for the first equation preview.
 * Never evaluates macros, resolves URLs, or emits HTML. Unknown commands
 * fail closed to a visible source-text fallback.
 */
export type MathNode =
  | { kind: "row"; children: MathNode[] }
  | { kind: "token"; value: string; role: "mi" | "mn" | "mo" }
  | { kind: "fraction"; numerator: MathNode; denominator: MathNode }
  | { kind: "root"; child: MathNode }
  | { kind: "scripts"; base: MathNode; sub?: MathNode; sup?: MathNode };

const commands: Readonly<Record<string, string>> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", epsilon: "ε",
  theta: "θ", lambda: "λ", mu: "μ", pi: "π", sigma: "σ",
  phi: "φ", omega: "ω", Gamma: "Γ", Delta: "Δ", Sigma: "Σ",
  Omega: "Ω", times: "×", cdot: "·", pm: "±", leq: "≤",
  geq: "≥", neq: "≠", infty: "∞", sum: "∑", prod: "∏",
  int: "∫", to: "→", rightarrow: "→", leftarrow: "←",
  in: "∈", forall: "∀", exists: "∃",
};

class UnsupportedMath extends Error {}
const MAX_NODES = 1_000;
const MAX_DEPTH = 24;

class Parser {
  private index = 0;
  private count = 0;
  constructor(private readonly source: string) {}
  private node<T extends MathNode>(value: T): T {
    if (++this.count > MAX_NODES) throw new UnsupportedMath("Expression too complex");
    return value;
  }
  private whitespace() {
    while (this.index < this.source.length && /\s/.test(this.source[this.index]!)) this.index++;
  }
  private group(depth: number): MathNode {
    this.whitespace();
    if (this.source[this.index] !== "{") throw new UnsupportedMath("Expected a group");
    this.index++;
    const contents = this.sequence(depth + 1, true);
    if (this.source[this.index] !== "}") throw new UnsupportedMath("Unclosed group");
    this.index++;
    return contents;
  }
  private atom(depth: number): MathNode {
    if (depth > MAX_DEPTH) throw new UnsupportedMath("Expression nesting too deep");
    this.whitespace();
    const ch = this.source[this.index];
    if (!ch) throw new UnsupportedMath("Missing expression");
    if (ch === "{") return this.group(depth);
    if (ch === "}" || ch === "^" || ch === "_") throw new UnsupportedMath("Unexpected token");
    if (ch === "\\") {
      this.index++;
      const command = /^[a-zA-Z]+/.exec(this.source.slice(this.index))?.[0];
      if (!command) throw new UnsupportedMath("Unsupported escape");
      this.index += command.length;
      if (command === "frac") {
        const numerator = this.group(depth);
        const denominator = this.group(depth);
        return this.node({ kind: "fraction", numerator, denominator });
      }
      if (command === "sqrt") return this.node({ kind: "root", child: this.group(depth) });
      if (!Object.hasOwn(commands, command)) throw new UnsupportedMath("Unsupported command");
      const value = commands[command]!;
      return this.node({ kind: "token", role: /[∑∏∫×·±≤≥≠→←∈∀∃]/.test(value) ? "mo" : "mi", value });
    }
    const remainder = this.source.slice(this.index);
    const number = /^\d+(?:\.\d+)?/.exec(remainder)?.[0];
    const word = /^[a-zA-Z]+/.exec(remainder)?.[0];
    const value = number ?? word ?? ch;
    if (!number && !word && !/[+\-*/=<>()[\],.:|!]/.test(ch)) {
      throw new UnsupportedMath("Unsupported symbol");
    }
    this.index += value.length;
    return this.node({ kind: "token", role: number ? "mn" : word ? "mi" : "mo", value });
  }
  private scripted(depth: number): MathNode {
    let base = this.atom(depth);
    let sub: MathNode | undefined;
    let sup: MathNode | undefined;
    while (true) {
      this.whitespace();
      const marker = this.source[this.index];
      if (marker !== "_" && marker !== "^") break;
      this.index++;
      this.whitespace();
      const argument = this.source[this.index] === "{"
        ? this.group(depth)
        : this.atom(depth + 1);
      if (marker === "_") {
        if (sub) throw new UnsupportedMath("Duplicate subscript");
        sub = argument;
      } else {
        if (sup) throw new UnsupportedMath("Duplicate superscript");
        sup = argument;
      }
    }
    if (sub || sup) base = this.node({ kind: "scripts", base, sub, sup });
    return base;
  }
  private sequence(depth: number, grouped: boolean): MathNode {
    if (depth > MAX_DEPTH) throw new UnsupportedMath("Expression nesting too deep");
    const children: MathNode[] = [];
    while (true) {
      this.whitespace();
      if (this.index === this.source.length || (grouped && this.source[this.index] === "}")) break;
      if (this.source[this.index] === "}") throw new UnsupportedMath("Unexpected closing brace");
      children.push(this.scripted(depth));
    }
    if (children.length === 0) throw new UnsupportedMath("Empty expression");
    return children.length === 1 ? children[0]! : this.node({ kind: "row", children });
  }
  parse(): MathNode {
    const result = this.sequence(0, false);
    if (this.index !== this.source.length) throw new UnsupportedMath("Unparsed content");
    return result;
  }
}

export function parseMathSubset(source: string): MathNode | null {
  if (source.length === 0 || source.length > 8_000 || !source.trim()) return null;
  // TeX preview is not an HTML parser: reject markup-like tags outright.
  // Ordinary < and > comparison operators remain supported.
  if (/<\/?[A-Za-z][^>]*>/.test(source)) return null;
  // The control-character range is intentional: reject unsafe authored input.
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(source.replace(/\s/g, ""))) return null;
  try {
    return new Parser(source).parse();
  } catch {
    return null;
  }
}
