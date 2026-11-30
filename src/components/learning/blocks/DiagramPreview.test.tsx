import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { DiagramPreview, isDiagramPayload } from "./DiagramPreview";

afterEach(cleanup);

const sample = {
  title: "Request flow",
  nodes: [
    { id: "start", label: "Start", shape: "terminal" as const, x: 250, y: 150 },
    { id: "check", label: "Authorized?", shape: "decision" as const, x: 500, y: 450 },
  ],
  edges: [{ from: "start", to: "check", label: "Next" }],
};

describe("DiagramPreview", () => {
  it("renders typed SVG shapes and a readable text alternative", () => {
    const view = render(() => <DiagramPreview payload={sample} />);
    expect(view.container.querySelectorAll("svg rect")).toHaveLength(1);
    expect(view.container.querySelectorAll("svg polygon")).toHaveLength(1);
    expect(view.container.querySelectorAll("svg line")).toHaveLength(1);
    expect(screen.getByText("Diagram text alternative")).toBeInTheDocument();
    expect(view.container.textContent).toContain("Start to Authorized?");
  });

  it("treats markup-like labels as inert text", () => {
    const payload = { ...sample, nodes: [{ ...sample.nodes[0], label: "<script>alert(1)</script>" }, sample.nodes[1]] };
    expect(isDiagramPayload(payload)).toBe(true);
    const view = render(() => <DiagramPreview payload={payload} />);
    expect(view.container.querySelector("script, iframe, foreignObject, image")).toBeNull();
    expect(view.container.textContent).toContain("<script>alert(1)</script>");
  });

  it("wraps long labels into SVG tspans and keeps the full accessible text", () => {
    const fullLabel = "Validate the entire request before processing";
    const payload = { ...sample, nodes: [{ ...sample.nodes[0], label: fullLabel }, sample.nodes[1]] };
    const view = render(() => <DiagramPreview payload={payload} />);
    const wraps = [...view.container.querySelectorAll("svg tspan")].map((part) => part.textContent ?? "");
    expect(wraps.length).toBeGreaterThan(1);
    expect(wraps.every((line) => line.length <= 20)).toBe(true);
    expect(view.container.querySelector("svg")?.textContent).toContain("Validate");
    expect(view.container.querySelector("ul")?.textContent).toContain(fullLabel);
  });

  it("blocks untrusted SVG fields and malformed graph references", () => {
    expect(isDiagramPayload(sample)).toBe(true);
    expect(isDiagramPayload({ ...sample, svg: "<svg />" })).toBe(false);
    expect(isDiagramPayload({ ...sample, edges: [{ from: "start", to: "missing" }] })).toBe(false);
    expect(isDiagramPayload({ ...sample, nodes: [...sample.nodes, sample.nodes[0]] })).toBe(false);
    expect(isDiagramPayload({ ...sample, nodes: [{ ...sample.nodes[0], x: Infinity }, sample.nodes[1]] })).toBe(false);
  });
});
