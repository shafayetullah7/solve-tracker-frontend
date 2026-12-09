import { apiUrl } from "../api-origin";
import { ApiError } from "../errors";
import {
  decodePersonHeader,
  decodePeopleTopics,
  decodePublicProblemsList,
  decodePublicTopicHeader,
  type ListPublicProblemsQuery,
  type PeopleActivityResponse,
  type PersonHeader,
  type PublicProblemsListResponse,
  type PublicTopicHeader,
} from "./people.api";
import { decodeProgressActivity } from "./progress.api";

async function publicFetch<T>(
  path: string,
  decode: (value: unknown) => T,
  signal?: AbortSignal,
  query?: Record<string, string | number | undefined>,
): Promise<T | "unavailable"> {
  const res = await fetch(apiUrl(path, query), { signal, credentials: "omit" });
  if (res.status === 404) return "unavailable";
  if (!res.ok) throw new ApiError("http", `Public request failed (${res.status}).`, res.status);
  return decode(await res.json());
}

export function createPublicPeopleApi() {
  return {
    async getProfile(handle: string, signal?: AbortSignal) {
      return publicFetch(
        `/public/people/${encodeURIComponent(handle.trim())}`,
        decodePersonHeader,
        signal,
      ) as Promise<PersonHeader | "unavailable">;
    },
    async getActivity(handle: string, weeks = 12, signal?: AbortSignal) {
      return publicFetch(
        `/public/people/${encodeURIComponent(handle.trim())}/activity`,
        decodeProgressActivity,
        signal,
        { weeks },
      ) as Promise<PeopleActivityResponse | "unavailable">;
    },
    async getTopics(handle: string, signal?: AbortSignal) {
      const result = await publicFetch(
        `/public/people/${encodeURIComponent(handle.trim())}/topics`,
        decodePeopleTopics,
        signal,
      );
      if (result === "unavailable") return "unavailable";
      return result.items;
    },
    async getTopicHeader(
      handle: string,
      topicId: string,
      signal?: AbortSignal,
    ): Promise<PublicTopicHeader | "unavailable"> {
      return publicFetch(
        `/public/people/${encodeURIComponent(handle.trim())}/topics/${encodeURIComponent(topicId)}`,
        decodePublicTopicHeader,
        signal,
      );
    },
    async listTopicProblems(
      handle: string,
      topicId: string,
      query: ListPublicProblemsQuery = { page: 1, pageSize: 50 },
      signal?: AbortSignal,
    ): Promise<PublicProblemsListResponse | "unavailable"> {
      return publicFetch(
        `/public/people/${encodeURIComponent(handle.trim())}/topics/${encodeURIComponent(topicId)}/problems`,
        decodePublicProblemsList,
        signal,
        {
          page: query.page,
          pageSize: query.pageSize,
          status: query.status,
          platform: query.platform,
        },
      );
    },
  };
}

export type PublicPeopleApi = ReturnType<typeof createPublicPeopleApi>;