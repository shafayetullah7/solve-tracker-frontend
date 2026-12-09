import { ApiError } from "./errors.ts";

type QueryValue = string | number | boolean | undefined;

/** Validates a backend origin: http(s), no credentials, path, query, or fragment. */
export function resolveApiOrigin(value: string | undefined): string {
  let target: URL;
  try {
    target = new URL(value ?? "");
  } catch {
    throw new Error("VITE_API_BASE_URL must be an explicit HTTP(S) origin.");
  }
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password ||
    target.pathname !== "/" ||
    target.search ||
    target.hash
  ) {
    throw new Error(
      "VITE_API_BASE_URL must be an HTTP(S) origin without credentials, path, query, or fragment.",
    );
  }
  return target.origin;
}

/** Build-time backend origin (`VITE_API_BASE_URL`). */
export function apiBaseUrl(): string {
  return resolveApiOrigin(import.meta.env.VITE_API_BASE_URL);
}

export function assertApiPath(path: string): void {
  if (
    !path.startsWith("/") ||
    path.startsWith("//") ||
    /[\\?#%]/.test(path) ||
    path.split("/").some((part) => part === "." || part === "..")
  ) {
    throw new ApiError(
      "contract",
      "API paths must be absolute-path references without traversal, encoding, query, or fragment.",
    );
  }
}

/** Absolute backend URL. Paths stay absolute (`/auth/session`) with no `/api` prefix. */
export function apiUrl(
  path: string,
  query?: Record<string, QueryValue | readonly QueryValue[]>,
): string {
  assertApiPath(path);
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    for (const entry of Array.isArray(value) ? value : [value]) {
      if (entry !== undefined) params.append(key, String(entry));
    }
  }
  const suffix = params.toString();
  return `${apiBaseUrl()}${path}${suffix ? `?${suffix}` : ""}`;
}
