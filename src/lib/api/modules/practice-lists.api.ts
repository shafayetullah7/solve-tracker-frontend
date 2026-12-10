import { createApiClient, type ApiClient } from "../client";
import { ApiError } from "../errors";
import type { operations } from "../generated/backend";

type Catalog = operations["PublicPracticeListsController_catalog"]["responses"][200]["content"]["application/json"];
type PublicList = operations["PublicPracticeListsController_detail"]["responses"][200]["content"]["application/json"];
type Membership = operations["PracticeListActionsController_library"]["responses"][200]["content"]["application/json"];
type CopyResult = operations["PracticeListActionsController_copy"]["responses"][201]["content"]["application/json"];
export type PracticePublicationPreview = operations["PracticePublicationController_preview"]["responses"][200]["content"]["application/json"];
type PublicationInput = operations["PracticePublicationController_publish"]["requestBody"]["content"]["application/json"];
type Publication = operations["PracticePublicationController_publish"]["responses"][200]["content"]["application/json"];

const publicClient = createApiClient({ credentials: "omit" });
const listPath = (id: string) => `/practice-lists/${encodeURIComponent(id)}`;
const publicationPath = (id: string) => `/topics/${encodeURIComponent(id)}/practice-publication`;

export const publicPracticeListsApi = {
  async catalog(query: { author?: string; topic?: string; after?: string }, signal: AbortSignal) {
    return await publicClient.request({ path: "/public/practice-lists", query, signal }) as Catalog;
  },
  async detail(id: string, signal: AbortSignal) {
    return await publicClient.request({ path: `/public${listPath(id)}`, signal }) as PublicList;
  },
};

export function createPracticeListsActions(client: ApiClient) {
  return {
    async library(id: string, signal: AbortSignal) {
      return await client.request({ path: `${listPath(id)}/library`, recoverAuth: true, signal }) as Membership;
    },
    async copy(id: string, revision: string) {
      try {
        return await client.request({
          path: `${listPath(id)}/copy`, method: "POST", body: { revision }, recoverAuth: true,
        }) as CopyResult;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return "unavailable" as const;
        throw error;
      }
    },
    async preview(topicId: string, signal?: AbortSignal) {
      return await client.request({ path: publicationPath(topicId), recoverAuth: true, signal }) as PracticePublicationPreview;
    },
    async publish(topicId: string, body: PublicationInput) {
      return await client.request({
        path: publicationPath(topicId), method: "PUT", body, recoverAuth: true,
      }) as Publication;
    },
    async unpublish(topicId: string) {
      await client.request({
        path: publicationPath(topicId), method: "DELETE", response: "empty", recoverAuth: true,
      });
    },
  };
}
