import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { CalloutBlock } from "./CalloutBlock";

afterEach(cleanup);

describe("CalloutBlock", () => {
  it("renders typed warning content with semantic structure", () => {
    const view = render(() => <CalloutBlock payload={{
      tone: "warning",
      title: "Rust lifetime reminder",
      body: "Use **Option<T>** rather than a dangling reference.",
    }} />);
    expect(screen.getByRole("region", { name: "Warning Rust lifetime reminder" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Rust lifetime reminder" })).toBeInTheDocument();
    expect(view.container.querySelector("strong")).toHaveTextContent("Option<T>");
    const region = screen.getByRole("region", { name: "Warning Rust lifetime reminder" });
    const labelIds = region.getAttribute("aria-labelledby")?.split(" ") ?? [];
    expect(labelIds).toHaveLength(2);
    expect(labelIds.map((id) => document.getElementById(id)?.textContent)).toEqual(["Warning", "Rust lifetime reminder"]);
    expect(view.container.querySelector("[data-callout-tone=warning]")).toHaveClass("border-l-amber-500");
  });

  it("distinguishes tone without depending on color alone", () => {
    const view = render(() => <>
      <CalloutBlock payload={{ tone: "note", title: "Context", body: "Details" }} />
      <CalloutBlock payload={{ tone: "tip", title: "Suggestion", body: "Try this" }} />
    </>);
    expect(screen.getByRole("region", { name: "Note Context" })).toHaveClass("border-l-sky-500");
    expect(screen.getByRole("region", { name: "Tip Suggestion" })).toHaveClass("border-l-emerald-500");
    expect(view.container.textContent).toContain("Note");
    expect(view.container.textContent).toContain("Tip");
    const regions = screen.getAllByRole("region");
    const ids = regions.flatMap((region) => (region.getAttribute("aria-labelledby") ?? "").split(" "));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("renders script-like source as inert text", () => {
    const view = render(() => <CalloutBlock payload={{
      tone: "note", title: "Examples", body: "<script>alert(1)</script>",
    }} />);
    expect(view.container.querySelector("script")).toBeNull();
    expect(view.container.textContent).toContain("<script>alert(1)</script>");
  });
});
