import type { ApiClient } from "../client";
import { ApiError } from "../errors";

export type ActivityResponse = {
  blockId: string;
  body: string;
  revision: string;
  updatedAt: string | null;
};

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function decode(value: unknown): ActivityResponse {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ApiError("contract", "Invalid activity response.");
  }
  const row = value as Record<string, unknown>;
  if (typeof row.blockId !== "string" || !uuid.test(row.blockId) ||
    typeof row.body !== "string" ||
    typeof row.revision !== "string" || !/^(0|[1-9][0-9]*)$/.test(row.revision) ||
    !(row.updatedAt === null || typeof row.updatedAt === "string")) {
    throw new ApiError("contract", "Invalid activity response.");
  }
  return row as ActivityResponse;
}

function route(guideId: string, blockId: string): string {
  if (!uuid.test(guideId) || !uuid.test(blockId)) {
    throw new ApiError("contract", "Invalid activity resource identifier.");
  }
  return `/learning/guides/${guideId}/activities/${blockId}/response`;
}

export function createActivityResponsesApi(client: ApiClient) {
  return {
    async get(guideId: string, blockId: string, signal?: AbortSignal) {
      return decode(await client.request({
        path: route(guideId, blockId), signal, recoverAuth: true,
      }));
    },
    async delete(guideId: string, blockId: string, expectedRevision: string): Promise<void> {
      if (!/^[1-9][0-9]*$/.test(expectedRevision))
        throw new ApiError("contract", "Invalid saved response revision.");
      const result = await client.request({
        path: route(guideId, blockId),
        method: "DELETE",
        body: { expectedRevision },
        recoverAuth: true,
      });
      if (!result || typeof result !== "object" || Array.isArray(result) ||
        (result as Record<string, unknown>).deleted !== true)
        throw new ApiError("contract", "Invalid response deletion receipt.");
    },
    async history(guideId: string, blockId: string): Promise<{
      items: { revision: string; body: string; savedAt: string }[];
    }> {
      const value = await client.request({
        path: route(guideId, blockId) + "/history",
        recoverAuth: true,
      });
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        throw new ApiError("contract", "Invalid activity response history.");
      }
      const items = (value as Record<string, unknown>).items;
      if (!Array.isArray(items) || items.length > 50 || !items.every((entry) =>
        entry && typeof entry === "object" && !Array.isArray(entry) &&
        typeof entry.revision === "string" && /^[1-9][0-9]*$/.test(entry.revision) &&
        typeof entry.body === "string" && entry.body.length <= 16000 &&
        typeof entry.savedAt === "string"
      )) throw new ApiError("contract", "Invalid activity response history.");
      return { items: items as { revision: string; body: string; savedAt: string }[] };
    },
    async save(guideId: string, blockId: string, expectedRevision: string, body: string) {
      if (body.length > 16_000) throw new ApiError("contract", "Response is too long.");
      return decode(await client.request({
        path: route(guideId, blockId),
        method: "PUT",
        body: { expectedRevision, body },
        recoverAuth: true,
      }));
    },
  };
}
