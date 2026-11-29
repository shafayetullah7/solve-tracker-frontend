import { describe, expect, test } from "vitest";
import { workspaceContext } from "./workspace-context";

describe("workspaceContext", () => {
  test("labels normal sections and creation routes", () => {
    expect(workspaceContext("/app/").section).toBe("Overview");
    expect(workspaceContext("/app/problems/new")).toEqual({ section: "Problems", detail: "Add problem", focused: false });
    expect(workspaceContext("/app/learning/import")).toEqual({ section: "Study guides", detail: "Import", focused: false });
  });

  test("identifies all focused learning modes", () => {
    for (const [route, detail] of [["study", "Study"], ["edit", "Author"], ["assessments", "Assessment"]]) {
      expect(workspaceContext("/app/learning/g/" + route + "/n/")).toEqual({ section: "Study guides", detail, focused: true });
    }
    expect(workspaceContext("/app/learning/g/structure").focused).toBe(false);
  });
});
