import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it } from "vitest";
import { isLearningImagePayload, LearningImageBlock, privateLearningImageUrl } from "./LearningImageBlock";

afterEach(cleanup);

const guide = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const asset = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("private image block", () => {
  it("only accepts valid private asset references and meaningful alternative text", () => {
    const payload = { assetId: asset, altText: "Microcontroller pin layout", caption: "Figure 1" };
    expect(isLearningImagePayload(payload)).toBe(true);
    for (const bad of [
      { ...payload, assetId: "../images/private" },
      { ...payload, assetId: "https://evil.example/image.png" },
      { ...payload, altText: " " },
      { ...payload, url: "https://evil.example/image.png" },
      { ...payload, storageKey: "private/file" },
    ]) expect(isLearningImagePayload(bad)).toBe(false);
  });

  it("builds only same-origin URLs from guide and asset UUIDs", () => {
    expect(privateLearningImageUrl(guide, asset))
      .toBe(`/api/learning/guides/${guide}/images/${asset}`);
    expect(privateLearningImageUrl("../../../etc", asset)).toBeUndefined();
    expect(privateLearningImageUrl(guide, "https://example.com")).toBeUndefined();
  });

  it("renders an accessible figure without leaking an object storage key", () => {
    render(() => <LearningImageBlock guideId={guide} payload={{
      assetId: asset, altText: "Microcontroller pin layout", caption: "Figure 1",
    }} />);
    expect(screen.getByRole("img", { name: "Microcontroller pin layout" }))
      .toHaveAttribute("src", `/api/learning/guides/${guide}/images/${asset}`);
    expect(screen.getByText("Figure 1")).toBeInTheDocument();
  });

  it("does not request a private image without a valid guide ID", () => {
    render(() => <LearningImageBlock payload={{ assetId: asset, altText: "Board" }} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText(/Private image preview/)).toBeInTheDocument();
  });
});
