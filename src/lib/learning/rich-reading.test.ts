import { describe, expect, it } from "vitest";
import { parseRichInline, parseRichReading } from "./rich-reading";

const tick = String.fromCharCode(96);

describe("safe rich reading parser", () => {
  it("keeps existing plain text readable without inventing formatting", () => {
    const input = "Ownership and borrowing matter.\nExamples follow.";
    expect(parseRichReading(input)).toEqual([{
      kind: "paragraph",
      inline: [{ kind: "text", text: input }],
    }]);
  });

  it("supports headings, emphasis, lists, quotes, horizontal rules and tables", () => {
    const src = [
      "## Borrowing",
      "Read **strong** and *emphasis* with " + tick + "let x = 1" + tick + ".",
      "",
      "- First",
      "- Second",
      "",
      "1. Third",
      "2. Fourth",
      "",
      "> Key takeaway",
      "",
      "| Concept | Description |",
      "| --- | --- |",
      "| Ownership | Resource belongs to one value |",
      "",
      "---",
    ].join("\n");
    const parsed = parseRichReading(src);
    expect(parsed.map((node) => node.kind)).toEqual([
      "heading", "paragraph", "unordered", "ordered", "quote", "table", "rule",
    ]);
    expect(parsed[1]).toMatchObject({ kind: "paragraph" });
    if (parsed[1]?.kind !== "paragraph") throw new Error("Expected paragraph");
    expect(parsed[1].inline.map((item) => item.kind)).toEqual([
      "text", "strong", "text", "em", "text", "code", "text",
    ]);
    if (parsed[5]?.kind !== "table") throw new Error("Expected table");
    expect(parsed[5].headers).toHaveLength(2);
    expect(parsed[5].rows).toHaveLength(1);
  });

  it("does not interpret headings or tables inside fenced source code as reading structure", () => {
    const src = [
      "~~~rust",
      "#[entry]",
      "fn main() {}",
      "## This is not a heading",
      "| Not | A table |",
      "~~~",
      "### Real heading",
    ].join("\n");
    const parsed = parseRichReading(src);
    expect(parsed.map((node) => node.kind)).toEqual(["code", "heading"]);
    expect(parsed[0]).toEqual({
      kind: "code",
      language: "rust",
      body: "#[entry]\nfn main() {}\n## This is not a heading\n| Not | A table |",
    });
    const backticks = [tick.repeat(4) + "markdown", tick.repeat(3), "## Not a step", tick.repeat(4)].join("\n");
    expect(parseRichReading(backticks)).toEqual([{
      kind: "code",
      language: "markdown",
      body: tick.repeat(3) + "\n## Not a step",
    }]);
  });

  it("accepts only HTTP(S) links with no embedded credentials", () => {
    const segments = parseRichInline([
      "[Documentation](https://doc.rust-lang.org/book/)",
      "[Unsafe](javascript:alert(1))",
      "[Credentials](https://u:p@example.com/path)",
    ].join(" "));
    expect(segments.filter((segment) => segment.kind === "link")).toEqual([{
      kind: "link",
      text: "Documentation",
      href: "https://doc.rust-lang.org/book/",
    }]);
    expect(segments.map((s) => s.text).join("")).toContain("[Unsafe](javascript:alert(1))");
    expect(segments.map((s) => s.text).join("")).toContain("Credentials");
  });

  it("leaves raw HTML visible as text without parsing or executing it", () => {
    const src = "<script>alert(1)</script>\nUse <T> generics in Rust.";
    const parsed = parseRichReading(src);
    expect(parsed).toEqual([{
      kind: "paragraph",
      inline: [{ kind: "text", text: src }],
    }]);
  });

  it("keeps unclosed code fences as code without dropping content", () => {
    expect(parseRichReading("~~~rust\nfn main() {}")).toEqual([{
      kind: "code", body: "fn main() {}", language: "rust",
    }]);
  });

  it("does not turn Rust identifiers with underscores into emphasis", () => {
    expect(parseRichInline("some_name and unsafe_cell")).toEqual([
      { kind: "text", text: "some_name and unsafe_cell" },
    ]);
  });
});
