import { apiUrl } from "../api-origin";
import { createApiClient } from "../client";
import { ApiError } from "../errors";
import type { operations } from "../generated/backend";

type Json<T extends keyof operations> = operations[T] extends {
  responses: { 200: { content: { "application/json": infer R } } };
} ? R : never;

export type PublicGuideCatalog = Json<"PublicLearningController_catalog">;
export type PublicGuideCard = PublicGuideCatalog["items"][number];
export type PublicGuide = Json<"PublicLearningController_guide">;
export type PublicCurriculumNode = PublicGuide["curriculum"][number];
export type PublicLesson = Json<"PublicLearningController_lesson">;
export type PublicGuideCatalogQuery = { q?: string; author?: string; after?: string };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const guidePath = (id: string) => `/public/learning/guides/${id}`;
// Guest reads never send cookies: the response must not depend on who asks.
const client = createApiClient({ credentials: "omit" });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function fail(what: string): never {
  throw new ApiError("contract", `Invalid public ${what} response.`);
}

function checkedId(value: string): string {
  if (!ID.test(value)) throw new ApiError("contract", "Invalid id.");
  return value.toLowerCase();
}

function decodeCard(value: unknown): PublicGuideCard {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string"
    || typeof value.description !== "string" || typeof value.publishedAt !== "string"
    || typeof value.updatedAt !== "string" || typeof value.lessonCount !== "number"
    || !isRecord(value.author) || typeof value.author.name !== "string"
    || typeof value.author.handle !== "string" || typeof value.author.profileVisible !== "boolean")
    fail("guide");
  return {
    id: value.id, title: value.title, description: value.description,
    publishedAt: value.publishedAt, updatedAt: value.updatedAt, lessonCount: value.lessonCount,
    author: { name: value.author.name, handle: value.author.handle, profileVisible: value.author.profileVisible },
  };
}

function decodeCurriculumNode(value: unknown): PublicCurriculumNode {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string"
    || (value.parentId !== null && typeof value.parentId !== "string") || typeof value.hasContent !== "boolean")
    fail("curriculum");
  return { id: value.id, parentId: value.parentId, title: value.title, hasContent: value.hasContent };
}

function decodeLesson(value: unknown): PublicLesson {
  if (!isRecord(value) || typeof value.id !== "string" || typeof value.title !== "string" || !Array.isArray(value.blocks))
    fail("lesson");
  return {
    id: value.id,
    title: value.title,
    blocks: value.blocks.map((block) => {
      if (!isRecord(block) || typeof block.id !== "string" || typeof block.type !== "string" || !isRecord(block.payload))
        fail("lesson block");
      return { id: block.id, type: block.type as PublicLesson["blocks"][number]["type"], payload: block.payload };
    }),
  };
}

/** Same-origin-safe URL of a lesson image, served only while the guide is public. */
export function publicLessonImageUrl(guideId: string, blockId: string): string {
  return apiUrl(`${guidePath(checkedId(guideId))}/images/${checkedId(blockId)}`);
}

export const publicLearningApi = {
  async catalog(query: PublicGuideCatalogQuery, signal?: AbortSignal): Promise<PublicGuideCatalog> {
    const value = await client.request({ path: "/public/learning/guides", query, signal });
    if (!isRecord(value) || !Array.isArray(value.items) || (value.next !== null && typeof value.next !== "string"))
      fail("catalog");
    return { items: value.items.map(decodeCard), next: value.next };
  },
  async guide(id: string, signal?: AbortSignal): Promise<PublicGuide> {
    const value = await client.request({ path: guidePath(checkedId(id)), signal });
    if (!isRecord(value) || !Array.isArray(value.curriculum)) fail("guide");
    return { ...decodeCard(value), curriculum: value.curriculum.map(decodeCurriculumNode) };
  },
  async lesson(id: string, lessonId: string, signal?: AbortSignal): Promise<PublicLesson> {
    return decodeLesson(await client.request({
      path: `${guidePath(checkedId(id))}/lessons/${checkedId(lessonId)}`, signal,
    }));
  },
};
