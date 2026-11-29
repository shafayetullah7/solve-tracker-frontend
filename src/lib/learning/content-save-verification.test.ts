import { describe, expect, test } from "vitest";
import { verifiesSavedContent } from "./content-save-verification";
import type { ContentBlock, ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type Draft = ReplaceNodeContentInput["blocks"][number];
function stored(type: ContentBlock["type"], payload: ContentBlock["payload"], position = 0): ContentBlock {
  return { id: "11111111-1111-4111-8111-111111111111", position, type, payload, schemaVersion: 1 };
}

describe("verifiesSavedContent", () => {
  test("accepts server normalization of text, code and problem URLs", () => {
    const draft: Draft[] = [
      { type: "text", payload: { body: "  <b>Hello</b>  " } },
      { type: "code", payload: { language: " rust ", body: "  let x = 1;\n" } },
      { type: "problem", payload: { url: "https://leetcode.com/problems/two-sum/#example", label: " Two sum " } },
    ];
    const url = "https://leetcode.com/problems/two-sum/";
    expect(verifiesSavedContent(draft, [
      stored("problem", { url, normalizedUrl: url, label: "Two sum" }, 2),
      stored("text", { body: "Hello" }, 0),
      stored("code", { language: "rust", body: "  let x = 1;\n" }, 1),
    ])).toBe(true);
  });
  test("rejects differing server content", () => {
    expect(verifiesSavedContent([{ type: "text", payload: { body: "Mine" } }], [stored("text", { body: "Other" })])).toBe(false);
  });
});
