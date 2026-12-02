import { render, screen, cleanup } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { ReadingMarkup } from "./ReadingMarkup";

afterEach(cleanup);

describe("ReadingMarkup", () => {
  it("renders semantic formatted lessons without rendering raw HTML", () => {
    const source = [
      "# Memory safety",
      "Important **ownership** and *borrowing*.",
      "",
      "- No double free",
      "- No data races",
      "",
      "| Topic | Example |",
      "| --- | --- |",
      "| Borrowing | &T |",
      "",
      "> Practice with references",
      "",
      "<script>alert('unsafe')</script>",
    ].join("\n");
    const { container } = render(() => <ReadingMarkup body={source} />);
    expect(screen.getByRole("heading", { level: 2, name: "Memory safety" })).toBeInTheDocument();
    expect(container.querySelector("strong")?.textContent).toBe("ownership");
    expect(container.querySelector("em")?.textContent).toBe("borrowing");
    expect(container.querySelectorAll("li")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(container.querySelector("blockquote")).toHaveTextContent("Practice with references");
    expect(container.querySelector("script")).toBeNull();
    expect(container.textContent).toContain("<script>alert('unsafe')</script>");
  });

  it("keeps unsafe Markdown URLs inert and marks external links", () => {
    const source = [
      "[Official reference](https://doc.rust-lang.org/book/)",
      "[Bad](javascript:alert(1))",
    ].join(" ");
    const { container } = render(() => <ReadingMarkup body={source} />);
    const link = screen.getByRole("link", { name: /Official reference/ });
    expect(link).toHaveAttribute("href", "https://doc.rust-lang.org/book/");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).toHaveAttribute("target", "_blank");
    expect(container.querySelectorAll("a")).toHaveLength(1);
    expect(container.textContent).toContain("javascript:alert(1)");
  });

  it("shows fenced code as selectable text without parsing its headings", () => {
    const ticks = String.fromCharCode(96).repeat(3);
    const source = [ticks + "rust", "# not a heading", "let x: Option<T> = None;", ticks].join("\n");
    const { container } = render(() => <ReadingMarkup body={source} />);
    expect(container.querySelectorAll("h2,h3,h4,h5,h6")).toHaveLength(0);
    expect(screen.getByLabelText("Code snippet")).toHaveTextContent("Option<T>");
    expect(container.querySelector("pre")?.className).toContain("overflow-x-auto");
  });

  it("keeps old plain text blocks as normal readable paragraphs", () => {
    const { container } = render(() => <ReadingMarkup body="A basic learning paragraph." />);
    expect(container.querySelector("p.break-words")).toHaveTextContent("A basic learning paragraph.");
    expect(container.querySelectorAll("a, table, script")).toHaveLength(0);
  });
});
