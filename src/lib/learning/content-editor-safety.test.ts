import { describe, expect, test } from "vitest";
import type { ContentBlock } from "../api/modules/learning-guides.api";
import { unreadableContentBlocks } from "./content-editor-safety";

function block(type: string, payload: unknown): ContentBlock {
  return { id: "11111111-1111-4111-8111-111111111111", position: 0, schemaVersion: 1, type, payload } as ContentBlock;
}

describe("unreadableContentBlocks", () => {
  test("accepts each supported block type", () => {
    expect(unreadableContentBlocks([
      block("text", { body: "Hello" }),
      block("code", { body: "fn main() {}", language: "rust" }),
      block("math", { mode: "display", source: "a^2+b^2=c^2" }),
      block("link", { url: "https://example.com", label: "Example" }),
      block("problem", { url: "https://leetcode.com/problems/two-sum/" }),
      block("assessment", { assessmentId: "22222222-2222-4222-8222-222222222222" }),
      block("checklist", { items: [{ id: "item-1", label: "Try it" }] }),
    ])).toEqual([]);
  });

  test("refuses future schema versions and unexpected fields in existing types", () => {
    const futureVersion = { ...block("text", { body: "Original" }), schemaVersion: 2 };
    expect(unreadableContentBlocks([
      futureVersion,
      block("text", { body: "Reading", richText: "Future format" }),
      block("checklist", { items: [{ id: "a", label: "A", checkedAt: 123 }] }),
      block("code", { body: "fn main() {}", language: "rust" }),
    ])).toEqual([0, 1, 2]);
  });

  test("accepts native callouts and refuses unknown tones or future fields", () => {
    expect(unreadableContentBlocks([
      block("callout", { tone: "note", title: "Remember", body: "**Ownership**" }),
      block("callout", { tone: "tip", title: "Practical Rust", body: "" }),
      block("callout", { tone: "warning", title: "No null dereference", body: "Use Option<T>" }),
    ])).toEqual([]);
    expect(unreadableContentBlocks([
      block("callout", { tone: "danger", title: "Unknown", body: "Text" }),
      block("callout", { tone: "note", title: "Malformed" }),
      block("callout", { tone: "note", title: "Unknown field", body: "Text", html: "<script>" }),
    ])).toEqual([0, 1, 2]);
  });

  test("rejects malformed math payloads without overwriting server content", () => {
    expect(unreadableContentBlocks([
      block("math", { mode: "inline", source: "x" }),
      block("math", { mode: "block", source: "x" }),
      block("math", { mode: "inline", source: " " }),
      block("math", { mode: "inline", source: "x", html: "<b>x</b>" }),
      block("math", { mode: "inline", source: "x", caption: "a".repeat(241) }),
    ])).toEqual([1, 2, 3, 4]);
  });

  test("accepts valid structured diagrams and blocks unsafe or broken graphs", () => {
    const diagram = {
      title: "Pipeline",
      nodes: [
        { id: "a", label: "Start", shape: "terminal", x: 200, y: 100 },
        { id: "b", label: "Check", shape: "decision", x: 500, y: 400 },
      ],
      edges: [{ from: "a", to: "b", label: "Proceed" }],
    };
    expect(unreadableContentBlocks([block("diagram", diagram)])).toEqual([]);
    expect(unreadableContentBlocks([
      block("diagram", { ...diagram, svg: "<script/>" }),
      block("diagram", { ...diagram, edges: [{ from: "a", to: "missing" }] }),
      block("diagram", { ...diagram, nodes: [diagram.nodes[0], diagram.nodes[0]] }),
    ])).toEqual([0, 1, 2]);
  });

  test("protects activity blocks from destructive edits of malformed stored content", () => {
    const valid = { title: "Build a driver", instructions: "Read the register.", estimatedMinutes: 40 };
    expect(unreadableContentBlocks([block("activity", valid)])).toEqual([]);
    expect(unreadableContentBlocks([
      block("activity", { ...valid, title: "  " }),
      block("activity", { ...valid, instructions: " " }),
      block("activity", { ...valid, estimatedMinutes: 0 }),
      block("activity", { ...valid, expectedOutcome: "x".repeat(4001) }),
      block("activity", { ...valid, executable: "<script>alert(1)</script>" }),
      block("activity", { ...valid, estimatedMinutes: 1.5 }),
    ])).toEqual([0, 1, 2, 3, 4, 5]);
  });

  test("blocks unsupported types and corrupt payloads before save", () => {
    expect(unreadableContentBlocks([
      block("text", { body: "Valid" }),
      block("image", { mediaId: "abc", alt: "Future media" }),
      block("code", { body: null }),
      block("checklist", { items: [{ id: "a" }] }),
      block("link", null),
    ])).toEqual([1, 2, 3, 4]);
  });
});
