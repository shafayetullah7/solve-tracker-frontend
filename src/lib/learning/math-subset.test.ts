import { describe, expect, it } from "vitest";
import { parseMathSubset } from "./math-subset";

describe("parseMathSubset", () => {
  it("parses fractions, grouped powers, roots and Greek letters", () => {
    const result = parseMathSubset(String.raw`\frac{\alpha_1}{\sqrt{x^2}}`);
    expect(result).not.toBeNull();
    expect(JSON.stringify(result)).toContain('"fraction"');
    expect(JSON.stringify(result)).toContain('"root"');
    expect(JSON.stringify(result)).toContain('"scripts"');
    expect(JSON.stringify(result)).toContain("α");
  });

  it("fails closed on untrusted extensions, macros, and unknown commands", () => {
    for (const source of [
      String.raw`\href{javascript:alert(1)}{click}`,
      String.raw`\htmlClass{evil}{x}`,
      String.raw`\newcommand{\x}{oops}`,
      String.raw`\unknown{x}`,
      String.raw`\constructor`,
      String.raw`\toString`,
      String.raw`\__proto__`,
      "<img src=x onerror=alert(1)>",
      String.raw`\frac{x}`,
      "x^{",
      "x__2",
      "x^2^3",
    ]) {
      expect(parseMathSubset(source)).toBeNull();
    }
  });

  it("bounds length, nesting and AST size", () => {
    expect(parseMathSubset("x".repeat(8_001))).toBeNull();
    expect(parseMathSubset(" ".repeat(15))).toBeNull();
    expect(parseMathSubset("{".repeat(40) + "x" + "}".repeat(40))).toBeNull();
    expect(parseMathSubset("x+".repeat(700))).toBeNull();
    expect(parseMathSubset("x\u0000")).toBeNull();
  });

  it("preserves operators and supports a simple equation", () => {
    const node = parseMathSubset("a^2+b^2=c^2");
    expect(node?.kind).toBe("row");
    expect(JSON.stringify(node)).toContain('"sup"');
  });
});
