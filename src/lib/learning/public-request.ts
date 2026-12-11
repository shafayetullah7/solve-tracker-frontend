import { ApiError } from "../api/errors";

/** Missing covers unpublished, deleted, draft and malformed IDs alike: readers cannot tell them apart. */
export type PublicLoadFailure = "missing" | "error";

export type PublicLoadResult<T> =
  | { key: string; value: T; failure?: never }
  | { key: string; value?: never; failure: PublicLoadFailure };

export function publicLoadFailure(error: unknown): PublicLoadFailure {
  return error instanceof ApiError && (error.status === 400 || error.status === 404) ? "missing" : "error";
}

export function formatPublicDate(iso: string): string {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(iso));
}
