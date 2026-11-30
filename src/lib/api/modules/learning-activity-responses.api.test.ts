import { describe, expect, it, vi } from "vitest";
import type { ApiClient } from "../client";
import { createActivityResponsesApi } from "./learning-activity-responses.api";

const GUIDE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const BLOCK = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function client(response: unknown) {
  const request = vi.fn().mockResolvedValue(response);
  return { request } as unknown as ApiClient;
}

describe("activity response API", () => {
  it("loads an empty draft and preserves response revisions", async () => {
    const raw = { blockId: BLOCK, body: "", revision: "0", updatedAt: null };
    const c = client(raw);
    expect(await createActivityResponsesApi(c).get(GUIDE, BLOCK)).toEqual(raw);
    expect(c.request).toHaveBeenCalledWith({
      path: `/learning/guides/${GUIDE}/activities/${BLOCK}/response`,
      signal: undefined,
      recoverAuth: true,
    });
  });

  it("sends compare-and-swap revisions rather than blind overwrites", async () => {
    const raw = { blockId: BLOCK, body: "Notes", revision: "2", updatedAt: "2026-11-30T12:00:00.000Z" };
    const c = client(raw);
    expect(await createActivityResponsesApi(c).save(GUIDE, BLOCK, "1", "Notes")).toEqual(raw);
    expect(c.request).toHaveBeenCalledWith(expect.objectContaining({
      method: "PUT", body: { expectedRevision: "1", body: "Notes" },
    }));
  });

  it("reads bounded response history without mutating any version", async () => {
    const result = { items: [
      { revision: "2", body: "Second draft", savedAt: "2026-11-30T12:00:00.000Z" },
      { revision: "1", body: "First draft", savedAt: "2026-11-30T11:00:00.000Z" },
    ] };
    const c = client(result);
    expect(await createActivityResponsesApi(c).history(GUIDE, BLOCK)).toEqual(result);
    expect(c.request).toHaveBeenCalledWith({
      path: `/learning/guides/${GUIDE}/activities/${BLOCK}/response/history`,
      recoverAuth: true,
    });
  });

  it("rejects malformed history entries", async () => {
    await expect(createActivityResponsesApi(client({
      items: [{ revision: "invalid", body: "", savedAt: "2026-11-30T12:00:00Z" }],
    })).history(GUIDE, BLOCK)).rejects.toThrow("Invalid activity response history");
  });

  it("deletes a private response only with its current revision", async () => {
    const c = client({ deleted: true });
    await createActivityResponsesApi(c).delete(GUIDE, BLOCK, "3");
    expect(c.request).toHaveBeenCalledWith({
      path: `/learning/guides/${GUIDE}/activities/${BLOCK}/response`,
      method: "DELETE",
      body: { expectedRevision: "3" },
      recoverAuth: true,
    });
    await expect(createActivityResponsesApi(c).delete(GUIDE, BLOCK, "0"))
      .rejects.toThrow("Invalid saved response revision");
  });

  it("rejects malformed private deletion receipts", async () => {
    await expect(createActivityResponsesApi(client({ deleted: false })).delete(GUIDE, BLOCK, "1"))
      .rejects.toThrow("Invalid response deletion receipt");
  });

  it("rejects malformed responses and oversized writes", async () => {
    await expect(createActivityResponsesApi(client({ body: "Bad" })).get(GUIDE, BLOCK))
      .rejects.toThrow("Invalid activity response");
    await expect(createActivityResponsesApi(client({})).save(GUIDE, BLOCK, "0", "x".repeat(16_001)))
      .rejects.toThrow("too long");
  });
});
