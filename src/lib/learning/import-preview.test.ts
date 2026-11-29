import { describe, expect, test } from "vitest";
import { matchingImportPreview, previewRows, type ReviewedImport } from "./import-preview";

const root = { localKey: "root", parentLocalKey: null, title: "Foundations" };
const child = { localKey: "child", parentLocalKey: "root", title: "Interrupts" };
const reviewed: ReviewedImport = {
  source: "# Foundations\n## Interrupts",
  format: "markdown",
  operationId: "operation",
  response: { importId: "preview", expiresAt: "2026-12-01T01:00:00Z", warnings: [], guidePreview: { title: "Foundations", nodeCount: 2, nodes: [root, child] } },
};
const now = Date.parse("2026-12-01T00:00:00Z");

describe("import preview", () => {
  test("reuses only an identical source and format before expiry", () => {
    expect(matchingImportPreview(reviewed, reviewed.source, "markdown", now)).toBe(reviewed);
    expect(matchingImportPreview(reviewed, reviewed.source + "\n## Timers", "markdown", now)).toBeUndefined();
    expect(matchingImportPreview(reviewed, reviewed.source, "json", now)).toBeUndefined();
    expect(matchingImportPreview(reviewed, reviewed.source, "markdown", Date.parse(reviewed.response.expiresAt))).toBeUndefined();
  });
  test("renders parents before children even if preview rows are unordered", () => {
    expect(previewRows([child, root])).toEqual({ valid: true, rows: [{ node: root, depth: 0 }, { node: child, depth: 1 }] });
  });
  test("rejects cycles, orphans and duplicate keys", () => {
    expect(previewRows([{ ...root, parentLocalKey: "child" }, child]).valid).toBe(false);
    expect(previewRows([child]).valid).toBe(false);
    expect(previewRows([root, root]).valid).toBe(false);
  });
});
