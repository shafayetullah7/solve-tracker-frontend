import { describe, expect, it, vi } from "vitest";
import { apiUrl } from "../api-origin";
import { createMediaApi } from "./media.api";
import { createApiClient } from "../client";

const id = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const image = { id, url: "https://res.cloudinary.com/demo/image/upload/sample.webp" };

describe("shared media API for learning blocks", () => {
  it("resolves an owned media id through the authenticated API", async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(image), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }));
    const media = createMediaApi({ fetch: fetcher as typeof fetch });
    await expect(media.resolveOwnedImage(id)).resolves.toEqual(image);
    expect(fetcher).toHaveBeenCalledWith(
      apiUrl(`/media/${id}`),
      expect.objectContaining({ credentials: "include", method: "GET" }),
    );
  });

  it("uses the authenticated product client for editor uploads", async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(image), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    }));
    const client = createApiClient({ fetch: fetcher as typeof fetch });
    const media = createMediaApi({ client });
    const file = new File(["png"], "diagram.png", { type: "image/png" });
    await expect(media.uploadImage(file)).resolves.toEqual(image);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(url).toBe(apiUrl("/media"));
    if (!init || !(init.body instanceof FormData))
      throw new Error("Expected authenticated multipart upload.");
    expect(init.method).toBe("POST");
    expect(init.headers).toMatchObject({ "X-Requested-With": "practice" });
    expect(init.body.get("file")).toBe(file);
  });

  it("rejects malformed ids without issuing a request", async () => {
    const fetcher = vi.fn();
    const media = createMediaApi({ fetch: fetcher as typeof fetch });
    await expect(media.resolveOwnedImage("../other")).rejects.toThrow("Invalid media id");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("reuses the same multipart upload endpoint for avatars and guide images", async () => {
    const fetcher = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(image), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    }));
    const media = createMediaApi({ fetch: fetcher as typeof fetch });
    const file = new File([new Uint8Array([0x89, 0x50])], "diagram.png", { type: "image/png" });
    await expect(media.uploadImage(file)).resolves.toEqual(image);
    await expect(media.uploadAvatar(file)).resolves.toEqual(image);
    expect(fetcher).toHaveBeenCalledTimes(2);
    for (const [url, init] of fetcher.mock.calls) {
      expect(url).toBe(apiUrl("/media"));
      if (!init || !(init.body instanceof FormData))
        throw new Error("Expected a multipart POST.");
      expect(init.method).toBe("POST");
      expect(init.body.get("file")).toBe(file);
    }
  });
});
