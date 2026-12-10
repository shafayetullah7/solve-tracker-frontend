import { createApiClient, type ApiClient } from "../client";
import { ApiError } from "../errors";
import type { operations } from "../generated/backend";

type Catalog = operations["PublicStarterCatalogController_catalog"]["responses"][200]["content"]["application/json"];
export type StarterList = operations["PublicStarterCatalogController_detail"]["responses"][200]["content"]["application/json"];
type Library = operations["StarterListActionsController_library"]["responses"][200]["content"]["application/json"];
type CopyResult = operations["StarterListActionsController_copy"]["responses"][201]["content"]["application/json"];

const publicClient = createApiClient({ credentials: "omit" });

export const starterCatalogApi = {
  async catalog(signal: AbortSignal) {
    return await publicClient.request({ path: "/public/discover/lists", signal }) as Catalog;
  },

  async detail(slug: string, signal: AbortSignal) {
    return await publicClient.request({
      path: `/public/discover/lists/${encodeURIComponent(slug)}`, signal,
    }) as StarterList;
  },
};

export function createStarterListActions(client: ApiClient) {
  const listPath = (slug: string) => `/discover/starter-lists/${encodeURIComponent(slug)}`;
  return {
    async library(slug: string, signal: AbortSignal) {
      return await client.request({
        path: `${listPath(slug)}/library`, recoverAuth: true, signal,
      }) as Library;
    },

    async copy(slug: string) {
      try {
        return await client.request({
          path: `${listPath(slug)}/copy`, method: "POST", recoverAuth: true,
        }) as CopyResult;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return "unavailable" as const;
        throw error;
      }
    },
  };
}
