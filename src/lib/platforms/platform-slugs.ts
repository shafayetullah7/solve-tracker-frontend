import type { CatalogSlug, PlatformPreviewFromUrl } from "./catalog-runtime";

/** Keep in sync with OpenAPI `PlatformsController_list` slug enum (regenerate via `pnpm api:generate`). */
export const CATALOG_SLUGS = [
  "codeforces",
  "leetcode",
  "codechef",
  "atcoder",
  "hackerrank",
  "geeksforgeeks",
  "kattis",
  "spoj",
  "cses",
  "beecrowd",
  "codewars",
  "hackerearth",
  "topcoder",
  "projecteuler",
  "uva",
  "aizu",
] as const satisfies readonly CatalogSlug[];

const KNOWN_CATALOG_SLUG_SET = new Set<string>(CATALOG_SLUGS);

export type { CatalogSlug };

export function isKnownCatalogSlug(value: string): value is CatalogSlug {
  return KNOWN_CATALOG_SLUG_SET.has(value);
}

export function isStoredPlatformSlug(
  value: string,
): value is CatalogSlug | "other" {
  return value === "other" || isKnownCatalogSlug(value);
}

export const STORED_PLATFORM_SLUGS = new Set<string>([
  ...CATALOG_SLUGS,
  "other",
]);

/** Judge names, as the backend catalog (`src/shared/platform-catalog.ts`) spells them. */
export const CATALOG_DISPLAY_NAMES: Record<CatalogSlug, string> = {
  codeforces: "Codeforces",
  leetcode: "LeetCode",
  codechef: "CodeChef",
  atcoder: "AtCoder",
  hackerrank: "HackerRank",
  geeksforgeeks: "GeeksforGeeks",
  kattis: "Kattis",
  spoj: "SPOJ",
  cses: "CSES",
  beecrowd: "beecrowd",
  codewars: "Codewars",
  hackerearth: "HackerEarth",
  topcoder: "Topcoder",
  projecteuler: "Project Euler",
  uva: "UVa Online Judge",
  aizu: "Aizu Online Judge",
};

/** Label when the runtime catalog is not loaded, e.g. on public pages. */
export function fallbackLabelForStoredSlug(slug: string): string {
  if (slug === "other") return "Other";
  if (isKnownCatalogSlug(slug)) return CATALOG_DISPLAY_NAMES[slug];
  return slug;
}

export function fallbackLabelFromUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "Enter a URL to detect the judge.";
  try {
    const host = new URL(trimmed).hostname.toLowerCase();
    return host || "Unknown judge";
  } catch {
    return "Unknown judge";
  }
}

/** Add/edit preview when runtime catalog is not available. */
export function fallbackPreviewFromUrl(url: string): PlatformPreviewFromUrl {
  const trimmed = url.trim();
  if (!trimmed) {
    return { slug: "other", label: "Enter a URL to detect the judge." };
  }
  return { slug: "other", label: fallbackLabelFromUrl(url) };
}