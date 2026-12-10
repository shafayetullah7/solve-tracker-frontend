import { safeReturnPath } from "./forms";

const STORAGE_KEY = "practice:pending-registration-return";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Keep the non-secret destination for the verification link opened in a new tab. */
export function rememberRegistrationReturn(id: string, destination: string | undefined) {
  const path = safeReturnPath(destination);
  if (!path) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id, path, expires: Date.now() + MAX_AGE_MS }));
  } catch {
    // The verification page URL also carries the destination for the current tab.
  }
}

export function readRegistrationReturn(id: string): string | undefined {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return undefined;
    const entry = JSON.parse(raw) as { id?: unknown; path?: unknown; expires?: unknown } | null;
    if (entry?.id !== id || typeof entry.path !== "string" ||
      typeof entry.expires !== "number" || entry.expires <= Date.now()) return undefined;
    return safeReturnPath(entry.path);
  } catch {
    return undefined;
  }
}
