import { apiUrl } from "../api-origin";
import { createApiClient, type ApiClient } from "../client";
import type { operations } from "../generated/backend";

type Ops = operations;
type Catalog = Ops["PublicStudyGuidesController_catalog"]["responses"][200]["content"]["application/json"];
export type PublicationEditor = Ops["StudyGuidePublicationController_editor"]["responses"][200]["content"]["application/json"];
export type PublicationPreview = Ops["StudyGuidePublicationController_preview"]["responses"][200]["content"]["application/json"];
export type PublicationLesson = Ops["PublicStudyGuidesController_lesson"]["responses"][200]["content"]["application/json"];
export type PublishedStudyGuide = Ops["PublicStudyGuidesController_detail"]["responses"][200]["content"]["application/json"];
export type PublicationInput = Ops["StudyGuidePublicationController_publish"]["requestBody"]["content"]["application/json"];

const ownerPath = (id: string) => `/learning/guides/${encodeURIComponent(id)}/publication`;
const publicPath = (id: string) => `/public/study-guides/${encodeURIComponent(id)}`;
const publicClient = createApiClient({ credentials: "omit" });

export function publishedStudyGuideImageUrl(id: string, blockId: string) {
  return apiUrl(`${publicPath(id)}/images/${encodeURIComponent(blockId)}`);
}

export const publishedStudyGuidesApi = {
  async catalog(query: { author?: string; topic?: string; after?: string }, signal: AbortSignal) {
    return await publicClient.request({ path: "/public/study-guides", query, signal }) as Catalog;
  },
  async detail(id: string, signal?: AbortSignal) {
    return await publicClient.request({ path: publicPath(id), signal }) as PublishedStudyGuide;
  },
  async lesson(id: string, lessonId: string, signal?: AbortSignal) {
    return await publicClient.request({
      path: `${publicPath(id)}/lessons/${encodeURIComponent(lessonId)}`, signal,
    }) as PublicationLesson;
  },
};

export function createStudyGuidePublicationApi(client: ApiClient) {
  return {
    async editor(id: string, signal: AbortSignal) {
      return await client.request({
        path: ownerPath(id), recoverAuth: true, signal,
      }) as PublicationEditor;
    },
    async preview(id: string, body: Omit<PublicationInput, "fingerprint"> & { lessonId?: string }, signal: AbortSignal) {
      return await client.request({
        path: `${ownerPath(id)}/preview`, method: "POST", body, recoverAuth: true, signal,
      }) as PublicationPreview;
    },
    async publish(id: string, body: PublicationInput, signal: AbortSignal) {
      return await client.request({
        path: ownerPath(id), method: "PUT", body, recoverAuth: true, signal,
      }) as NonNullable<PublicationEditor["publication"]>;
    },
    async unpublish(id: string, signal: AbortSignal) {
      await client.request({
        path: ownerPath(id), method: "DELETE", response: "empty", recoverAuth: true, signal,
      });
    },
  };
}
