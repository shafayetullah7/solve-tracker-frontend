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
    expect(screen.getByRole("region", { name: "Warning callout" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Rust lifetime reminder" })).toBeInTheDocument();
    expect(view.container.querySelector("strong")).toHaveTextContent("Option<T>");
    expect(view.container.querySelector("[data-callout-tone=warning]")).toBeInTheDocument();
  });

  it("renders script-like source as inert text", () => {
    const view = render(() => <CalloutBlock payload={{
      tone: "note", title: "Examples", body: "<script>alert(1)</script>",
    }} />);
    expect(view.container.querySelector("script")).toBeNull();
    expect(view.container.textContent).toContain("<script>alert(1)</script>");
  });
});
