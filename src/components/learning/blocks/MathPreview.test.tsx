import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@solidjs/testing-library";
import { MathPreview } from "./MathPreview";

afterEach(cleanup);

describe("MathPreview", () => {
  it("renders supported equations as native MathML without injecting HTML", () => {
    const view = render(() => <MathPreview payload={{
      mode: "display",
      source: String.raw`\\frac{a}{b}=\\alpha^2`,
      caption: "Fraction example",
    }} />);
    const math = view.container.querySelector("math");
    expect(math).toBeInTheDocument();
    expect(math).toHaveAttribute("aria-label", "Fraction example");
    expect(math).toHaveAttribute("display", "block");
    expect(view.container.querySelector("mfrac")).toBeInTheDocument();
    expect(view.container.querySelector("msup")).toBeInTheDocument();
    expect(screen.getByText("Fraction example", { selector: "figcaption" })).toBeInTheDocument();
    expect(view.container.querySelector("script,iframe,a,img")).toBeNull();
  });

  it("preserves unsupported or dangerous notation as inert readable text", () => {
    const source = String.raw`\\href{javascript:alert(1)}{unsafe}`;
    const view = render(() => <MathPreview payload={{
      mode: "inline", source,
    }} />);
    expect(view.container.querySelector("math")).toBeNull();
    expect(view.container.querySelector("code")).toHaveTextContent(source);
    expect(view.container.querySelector("script,iframe,a,img,svg")).toBeNull();
    expect(screen.getByRole("img", { name: /Equation.*unsupported notation/ })).toBeInTheDocument();
  });

  it("renders multiple equations independently with labeled MathML", () => {
    const view = render(() => <>
      <MathPreview payload={{ mode: "inline", source: "a^2", caption: "First" }} />
      <MathPreview payload={{ mode: "inline", source: "b_2", caption: "Second" }} />
    </>);
    expect(view.container.querySelectorAll("math")).toHaveLength(2);
    expect(view.container.querySelectorAll("msup")).toHaveLength(1);
    expect(view.container.querySelectorAll("msub")).toHaveLength(1);
    expect(view.container.querySelectorAll("math")[0]).toHaveAttribute("aria-label", "First");
    expect(view.container.querySelectorAll("math")[1]).toHaveAttribute("aria-label", "Second");
  });
});
