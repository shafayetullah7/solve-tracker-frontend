import { describe, expect, test } from "vitest";
import { isHiddenFromReaders } from "./draft-visibility";

const nodes = [
  { id: "root", parentId: null, draft: false },
  { id: "draft", parentId: "root", draft: true },
  { id: "inside", parentId: "draft", draft: false },
  { id: "sibling", parentId: "root", draft: false },
];

describe("isHiddenFromReaders", () => {
  test("hides drafts and everything inside them", () => {
    expect(isHiddenFromReaders(nodes, "draft")).toBe(true);
    expect(isHiddenFromReaders(nodes, "inside")).toBe(true);
  });

  test("keeps other steps visible", () => {
    expect(isHiddenFromReaders(nodes, "root")).toBe(false);
    expect(isHiddenFromReaders(nodes, "sibling")).toBe(false);
    expect(isHiddenFromReaders(nodes, "missing")).toBe(false);
  });
});
