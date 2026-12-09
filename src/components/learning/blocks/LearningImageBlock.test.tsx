import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, it, vi } from "vitest";
import { apiUrl } from "../../../lib/api/api-origin";
import { isLearningImagePayload, LearningImageBlock, learningImageUrl } from "./LearningImageBlock";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const guide = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const asset = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("private image block", () => {
  it("only accepts valid media references and meaningful alternative text", () => {
    const payload = { mediaId: asset, altText: "Microcontroller pin layout", caption: "Figure 1" };
    expect(isLearningImagePayload(payload)).toBe(true);
    for (const bad of [
      { ...payload, mediaId: "../images/private" },
      { ...payload, mediaId: "https://evil.example/image.png" },
      { ...payload, altText: " " },
      { ...payload, url: "https://evil.example/image.png" },
      { ...payload, storageKey: "private/file" },
    ]) expect(isLearningImagePayload(bad)).toBe(false);
  });

  it("builds API URLs only from guide and asset UUIDs", () => {
    expect(learningImageUrl(guide, asset)).toBe(
      apiUrl(`/learning/guides/${guide}/images/${asset}`),
    );
    expect(learningImageUrl("../../../etc", asset)).toBeUndefined();
    expect(learningImageUrl(guide, "https://example.com")).toBeUndefined();
  });

  it("renders an accessible figure from the credentialed delivery URL", async () => {
    const delivery = "https://res.cloudinary.com/demo/image/upload/example.webp";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ url: delivery }), {
      status: 200,
      headers: { "content-type": "application/json" },
    })));
    render(() => <LearningImageBlock guideId={guide} payload={{
      mediaId: asset, altText: "Microcontroller pin layout", caption: "Figure 1",
    }} />);
    expect(await screen.findByRole("img", { name: "Microcontroller pin layout" }))
      .toHaveAttribute("src", delivery);
    expect(screen.getByText("Figure 1")).toBeInTheDocument();
    expect(vi.mocked(fetch).mock.calls[0]?.[0]).toBe(
      apiUrl(`/learning/guides/${guide}/images/${asset}`),
    );
  });

  it("does not request a private image without a valid guide ID", () => {
    render(() => <LearningImageBlock payload={{ mediaId: asset, altText: "Board" }} />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText(/Image preview/)).toBeInTheDocument();
  });
});
