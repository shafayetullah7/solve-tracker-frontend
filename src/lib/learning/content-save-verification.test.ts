import { describe, expect, test } from "vitest";
import { verifiesSavedContent } from "./content-save-verification";
import type { ContentBlock, ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type Draft = ReplaceNodeContentInput["blocks"][number];
function stored(type: ContentBlock["type"], payload: ContentBlock["payload"], position = 0): ContentBlock {
  return { id: "11111111-1111-4111-8111-111111111111", position, type, payload, schemaVersion: 1 };
}

describe("verifiesSavedContent", () => {
  test("accepts exact reading source and normalized code and problem URLs", () => {
    const draft: Draft[] = [
      { type: "text", payload: { body: "  <b>Hello</b>  " } },
      { type: "code", payload: { language: " rust ", body: "  let x = 1;\n" } },
      { type: "problem", payload: { url: "https://leetcode.com/problems/two-sum/#example", label: " Two sum " } },
    ];
    const url = "https://leetcode.com/problems/two-sum/";
    expect(verifiesSavedContent(draft, [
      stored("problem", { url, normalizedUrl: url, label: "Two sum" }, 2),
      stored("text", { body: "  <b>Hello</b>  " }, 0),
      stored("code", { language: "rust", body: "  let x = 1;\n" }, 1),
    ])).toBe(true);
  });
  test("confirms native callout and math blocks after PostgreSQL readback", () => {
    const callout: Draft = {
      type: "callout",
      payload: { tone: "warning", title: "Borrowing", body: "Use **Option<T>**" },
    };
    const math: Draft = {
      type: "math",
      payload: { mode: "display", source: "a^2+b^2=c^2", caption: "Pythagoras" },
    };
    expect(verifiesSavedContent([callout, math], [
      stored("math", math.payload, 1),
      stored("callout", callout.payload, 0),
    ])).toBe(true);
    expect(verifiesSavedContent([callout, math], [
      stored("callout", callout.payload, 0),
      stored("math", { ...math.payload, source: "a^2-b^2=c^2" }, 1),
    ])).toBe(false);
  });

  test("confirms reading content without trimming or stripping angle brackets", () => {
    const source = "  Rust Option<T> and <script>literal</script>  ";
    expect(verifiesSavedContent(
      [{ type: "text", payload: { body: source } }],
      [stored("text", { body: source })],
    )).toBe(true);
  });

  test("verifies diagram saves while retaining stable node IDs and edges", () => {
    const diagram: Draft = {
      type: "diagram",
      payload: {
        title: "Pipeline",
        nodes: [
          { id: "start", label: "Start", shape: "terminal", x: 200, y: 120 },
          { id: "check", label: "Check", shape: "decision", x: 500, y: 420 },
        ],
        edges: [{ from: "start", to: "check" }],
      },
    };
    expect(verifiesSavedContent([diagram], [stored("diagram", diagram.payload)])).toBe(true);
    expect(verifiesSavedContent([diagram], [stored("diagram", {
      ...diagram.payload, edges: [],
    })])).toBe(false);
  });

  test("confirms normalized activities and rejects changed instructions or estimates", () => {
    const draft: Draft = {
      type: "activity",
      payload: {
        title: "  Build a sensor driver  ",
        instructions: "  Read the register.  ",
        expectedOutcome: "  A valid output. ",
        estimatedMinutes: 35,
      },
    };
    const saved = {
      title: "Build a sensor driver",
      instructions: "Read the register.",
      expectedOutcome: "A valid output.",
      estimatedMinutes: 35,
    };
    expect(verifiesSavedContent([draft], [stored("activity", saved)])).toBe(true);
    expect(verifiesSavedContent([draft], [stored("activity", {
      ...saved, instructions: "Read a different register.",
    })])).toBe(false);
    expect(verifiesSavedContent([draft], [stored("activity", {
      ...saved, estimatedMinutes: 30,
    })])).toBe(false);
  });

  test("confirms an activity without optional metadata", () => {
    const draft: Draft = { type: "activity", payload: {
      title: "Hands-on practice", instructions: "Try an exercise.",
    } };
    expect(verifiesSavedContent([draft], [stored("activity", draft.payload)])).toBe(true);
  });

  test("rejects differing server content", () => {
    expect(verifiesSavedContent([{ type: "text", payload: { body: "Mine" } }], [stored("text", { body: "Other" })])).toBe(false);
  });
});
