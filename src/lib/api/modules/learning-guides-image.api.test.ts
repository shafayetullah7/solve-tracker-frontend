import { describe, expect, it, vi } from "vitest";
import { createLearningGuidesApi } from "./learning-guides.api";
import { createApiClient } from "../client";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const assetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const receipt = {
  assetId, guideId, mimeType: "image/webp", byteSize: 120,
  width: 200, height: 100, altText: "Board wiring",
};
const json = (data: unknown) => new Response(JSON.stringify(data), {
  status: 201, headers: { "Content-Type": "application/json" },
});

describe("learning guide private image API", () => {
  it("uploads a single file and alternative text via the shared transport", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(receipt));
    const api = createLearningGuidesApi(createApiClient({ fetch: fetcher }));
    const file = new File(["image"], "board.png", { type: "image/png" });
    const result = await api.uploadImage(guideId, file, " Board wiring ");
    expect(result).toEqual(receipt);
    const [path, init] = fetcher.mock.calls[0]!;
    expect(path).toBe(`/api/learning/guides/${guideId}/images`);
    expect(init?.method).toBe("POST");
    const form = init?.body as FormData;
    expect(form.get("file")).toBe(file);
    expect(form.get("altText")).toBe("Board wiring");
    expect(init?.headers).not.toHaveProperty("Content-Type");
    expect(init?.headers).toMatchObject({ "X-Requested-With": "practice",
      "X-Upload-Request-Id": expect.stringMatching(/^[0-9a-f-]{36}$/i) });
  });

  it("preserves a caller-supplied request ID for ambiguous retries", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json(receipt));
    const api = createLearningGuidesApi(createApiClient({ fetch: fetcher }));
    const file = new File(["image"], "board.png", { type: "image/png" });
    const requestId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    await api.uploadImage(guideId, file, "Board wiring", undefined, requestId);
    await api.uploadImage(guideId, file, "Board wiring", undefined, requestId);
    expect(fetcher.mock.calls.map(call =>
      (call[1]?.headers as Record<string, string>)["X-Upload-Request-Id"],
    )).toEqual([requestId, requestId]);
  });

  it("does not send invalid images or guide identifiers", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const api = createLearningGuidesApi(createApiClient({ fetch: fetcher }));
    await expect(api.uploadImage("../admin",
      new File(["image"], "board.png", { type: "image/png" }), "Board"))
      .rejects.toMatchObject({ kind: "contract" });
    await expect(api.uploadImage(guideId,
      new File(["svg"], "board.svg", { type: "image/svg+xml" }), "Board"))
      .rejects.toMatchObject({ kind: "contract" });
    await expect(api.uploadImage(guideId,
      new File(["image"], "board.png", { type: "image/png" }), "  "))
      .rejects.toMatchObject({ kind: "contract" });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("rejects cross-guide or malformed receipts", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(json({
      ...receipt, guideId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    }));
    const api = createLearningGuidesApi(createApiClient({ fetch: fetcher }));
    await expect(api.uploadImage(guideId,
      new File(["image"], "board.png", { type: "image/png" }), "Board"))
      .rejects.toThrow(/invalid upload receipt/);
  });
});
