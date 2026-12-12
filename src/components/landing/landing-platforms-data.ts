import { CATALOG_DISPLAY_NAMES, CATALOG_SLUGS, type CatalogSlug } from "../../lib/platforms/platform-slugs";

export type LandingPlatformCell = {
  slug: CatalogSlug;
  name: string;
  baseUrl: string;
};

/** Judge home pages, as the backend catalog (`src/shared/platform-catalog.ts`) lists them. */
const BASE_URLS: Record<CatalogSlug, string> = {
  codeforces: "https://codeforces.com",
  leetcode: "https://leetcode.com",
  codechef: "https://www.codechef.com",
  atcoder: "https://atcoder.jp",
  hackerrank: "https://www.hackerrank.com",
  geeksforgeeks: "https://www.geeksforgeeks.org",
  kattis: "https://open.kattis.com",
  spoj: "https://www.spoj.com",
  cses: "https://cses.fi",
  beecrowd: "https://www.beecrowd.com.br",
  codewars: "https://www.codewars.com",
  hackerearth: "https://www.hackerearth.com",
  topcoder: "https://www.topcoder.com",
  projecteuler: "https://projecteuler.net",
  uva: "https://onlinejudge.org",
  aizu: "https://judge.u-aizu.ac.jp",
};

/** Every supported judge, alphabetically; part of the page's initial HTML. */
export const LANDING_PLATFORM_CELLS: readonly LandingPlatformCell[] = CATALOG_SLUGS
  .map((slug) => ({ slug, name: CATALOG_DISPLAY_NAMES[slug], baseUrl: BASE_URLS[slug] }))
  .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
