import { describe, expect, test } from "vitest";
import { applyReadingFormat } from "./reading-formatting";

describe("applyReadingFormat", () => {
  test("wraps selected text without modifying surrounding lesson text", () => {
    expect(applyReadingFormat("Rust borrowing works", 5, 14, "bold")).toEqual({
      text: "Rust **borrowing** works",
      selectionStart: 7,
      selectionEnd: 16,
    });
    const italic = applyReadingFormat("Use references", 4, 14, "italic");
    expect(italic.text).toBe("Use *references*");
  });

  test("inserts selectable placeholders into empty selections", () => {
    expect(applyReadingFormat("Rust ", 5, 5, "bold")).toEqual({
      text: "Rust **bold text**",
      selectionStart: 7,
      selectionEnd: 16,
    });
    const link = applyReadingFormat("", 0, 0, "link");
    expect(link.text).toBe("[link text](https://example.com)");
    expect(link.text.slice(link.selectionStart, link.selectionEnd)).toBe("link text");
  });

  test("inserts selectable inline code markers", () => {
    const result = applyReadingFormat("Option<T>", 0, 9, "inline-code");
    expect(result.text).toBe("\x60Option<T>\x60");
    expect(result.text.slice(result.selectionStart, result.selectionEnd)).toBe("Option<T>");
  });

  test("adds or replaces a heading only on the current line", () => {
    const result = applyReadingFormat("before\n### Ownership\nafter", 10, 10, "heading");
    expect(result.text).toBe("before\n## Ownership\nafter");
    expect(result.text.slice(result.selectionStart, result.selectionEnd)).toBe("Ownership");
    expect(applyReadingFormat("An introduction", 0, 0, "heading").text)
      .toBe("## An introduction");
  });

  test("adds list and quote prefixes to complete selected lines", () => {
    const source = "Intro\nFirst\nSecond\nEnd";
    const bullets = applyReadingFormat(source, 6, 18, "bullet");
    expect(bullets.text).toBe("Intro\n- First\n- Second\nEnd");
    const quote = applyReadingFormat("First\nSecond", 0, 12, "quote");
    expect(quote.text).toBe("> First\n> Second");
    expect(applyReadingFormat("", 0, 0, "bullet")).toEqual({
      text: "- Item", selectionStart: 2, selectionEnd: 6,
    });
  });

  test("clamps malformed selection indexes safely", () => {
    expect(applyReadingFormat("hello", -100, 1000, "bold").text).toBe("**hello**");
    expect(applyReadingFormat("hello", 4, 1, "italic").text).toBe("h*ell*o");
  });

  test("never parses or executes source strings", () => {
    const raw = "<script>alert(1)</script> and Vec<T>";
    const result = applyReadingFormat(raw, 0, raw.length, "bold");
    expect(result.text).toBe("**" + raw + "**");
  });
});
