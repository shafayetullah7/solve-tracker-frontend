import { createApiClient, type ApiClient } from "../client";
import type { operations } from "../generated/backend";

type Catalog = operations["PublicLearningOutlinesController_catalog"]["responses"][200]["content"]["application/json"];
export type PublicLearningOutline = operations["PublicLearningOutlinesController_detail"]["responses"][200]["content"]["application/json"];
export type OutlineEditor = operations["LearningOutlinePublicationController_editor"]["responses"][200]["content"]["application/json"];
export type OutlinePublicationInput = operations["LearningOutlinePublicationController_publish"]["requestBody"]["content"]["application/json"];
type Publication = operations["LearningOutlinePublicationController_publish"]["responses"][200]["content"]["application/json"];

const publicClient = createApiClient({ credentials: "omit" });
const editorPath = (id: string) => `/learning/guides/${encodeURIComponent(id)}/outline-publication`;

export const publicLearningOutlinesApi = {
  async catalog(query: { author?: string; topic?: string; after?: string }, signal: AbortSignal) {
    return await publicClient.request({ path: "/public/learning-outlines", query, signal }) as Catalog;
  },
  async detail(id: string, signal: AbortSignal) {
    return await publicClient.request({
      path: `/public/learning-outlines/${encodeURIComponent(id)}`, signal,
    }) as PublicLearningOutline;
  },
};

export function createLearningOutlineActions(client: ApiClient) {
  return {
    async editor(guideId: string, signal: AbortSignal) {
      return await client.request({ path: editorPath(guideId), recoverAuth: true, signal }) as OutlineEditor;
    },
    async publish(guideId: string, body: OutlinePublicationInput) {
      return await client.request({
        path: editorPath(guideId), method: "PUT", body, recoverAuth: true,
      }) as Publication;
    },
    async unpublish(guideId: string) {
      await client.request({
        path: editorPath(guideId), method: "DELETE", response: "empty", recoverAuth: true,
      });
    },
  };
}
