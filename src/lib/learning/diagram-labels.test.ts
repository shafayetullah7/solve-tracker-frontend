import { describe, expect, it } from "vitest";
import { diagramLabelLines } from "./diagram-labels";

describe("diagramLabelLines", () => {
  it("keeps short labels unchanged", () => {
    expect(diagramLabelLines("Start", "terminal")).toEqual(["Start"]);
    expect(diagramLabelLines("Authorized?", "decision")).toEqual(["Authorized?"]);
  });
  it("wraps long labels across a maximum of three centered lines", () => {
    const result = diagramLabelLines("Validate the user request before processing", "box");
    expect(result.length).toBeGreaterThan(1);
    expect(result.length).toBeLessThanOrEqual(3);
    expect(result.every((line) => line.length <= 20)).toBe(true);
    expect(result.join(" ")).toContain("Validate");
  });
  it("fits narrow decisions and ellipsizes only when source overflows", () => {
    const result = diagramLabelLines("A very long decision label that cannot fit inside the diamond safely", "decision");
    expect(result).toHaveLength(3);
    expect(result[2]?.endsWith("…")).toBe(true);
    expect(result.every((line) => line.length <= 12)).toBe(true);
  });
  it("splits long unbroken tokens instead of exceeding a node boundary", () => {
    const result = diagramLabelLines("X".repeat(80), "box");
    expect(result).toHaveLength(3);
    expect(result.every((line) => line.length <= 20)).toBe(true);
    expect(result[2]?.endsWith("…")).toBe(true);
  });
});
