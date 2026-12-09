import { apiUrl } from "../api/api-origin";
import { safeReturnPath } from "./forms";

/** Full navigation to Nest OAuth start on the API origin (not the JSON API client). */
export function googleOAuthStartHref(next?: string): string {
  const safe = safeReturnPath(next);
  return apiUrl("/auth/google", safe ? { next: safe } : undefined);
}

export function googleOAuthLinkHref(next = "/app/profile"): string {
  const safe = safeReturnPath(next) ?? "/app/profile";
  return apiUrl("/auth/google", { mode: "link", next: safe });
}