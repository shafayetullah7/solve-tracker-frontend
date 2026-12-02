import { afterEach, describe, expect, test, vi } from "vitest";
import { seoDocuments } from "./seo-middleware";
import { validatePublicOrigin } from "../src/lib/site/validate-public-origin";

afterEach(() => vi.unstubAllEnvs());

describe("public origin", () => {
  test("accepts HTTPS and local HTTP only", () => {
    expect(validatePublicOrigin("https://practice.example/")).toBe("https://practice.example");
    expect(validatePublicOrigin("http://localhost:3001")).toBe("http://localhost:3001");
    for (const value of ["http://practice.example", "https://practice.example/path", "https://user@practice.example", "https://practice.example/?x=1", "invalid"]) {
      expect(validatePublicOrigin(value)).toBeUndefined();
    }
  });
});

describe("seoDocuments", () => {
  const request = (path: string, method = "GET") => seoDocuments(
    { request: new Request("http://untrusted.example" + path, { method }) } as Parameters<typeof seoDocuments>[0],
    async () => new Response("fallback", { status: 404 }),
  );
  test("uses configured origin and only indexable URLs", async () => {
    vi.stubEnv("VITE_PUBLIC_SITE_URL", "https://practice.example");
    const response = await request("/sitemap.xml");
    expect(response.headers.get("content-type")).toContain("application/xml");
    const body = await response.text();
    expect(body).toContain("<loc>https://practice.example/</loc>");
    expect(body).not.toMatch(/untrusted|\/login|\/register|\/app\//);
    const robots = await (await request("/robots.txt")).text();
    expect(robots).toContain("Sitemap: https://practice.example/sitemap.xml");
    expect(robots).not.toContain("Disallow: /app");
  });
  test("serves one complete robots policy using only the trusted configured origin", async () => {
    vi.stubEnv("VITE_PUBLIC_SITE_URL", "https://practice.example");
    const response = await request("/robots.txt");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(await response.text()).toBe(
      "User-agent: *\\nAllow: /\\nDisallow: /api/\\n\\nSitemap: https://practice.example/sitemap.xml\\n",
    );
  });

  test("sitemap contains only the canonical indexable homepage", async () => {
    vi.stubEnv("VITE_PUBLIC_SITE_URL", "https://practice.example");
    const response = await request("/sitemap.xml");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/xml; charset=utf-8");
    expect(response.headers.get("cache-control")).toBe("public, max-age=3600");
    const xml = await response.text();
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(xml.match(/<url>/g)).toHaveLength(1);
    expect(xml).toContain("<loc>https://practice.example/</loc>");
    expect(xml).not.toContain("http://untrusted.example");
  });

  test.each(["/robots.txt", "/sitemap.xml"])("%s GET and HEAD agree on headers", async (path) => {
    vi.stubEnv("VITE_PUBLIC_SITE_URL", "https://practice.example");
    const get = await request(path);
    const head = await request(path, "HEAD");
    expect(head.status).toBe(get.status);
    expect(head.headers.get("content-type")).toBe(get.headers.get("content-type"));
    expect(head.headers.get("cache-control")).toBe(get.headers.get("cache-control"));
    expect(await head.text()).toBe("");
  });

  test("supports HEAD and rejects writes", async () => {
    vi.stubEnv("VITE_PUBLIC_SITE_URL", "https://practice.example");
    expect(await (await request("/sitemap.xml", "HEAD")).text()).toBe("");
    expect((await request("/robots.txt", "POST")).status).toBe(405);
    expect((await request("/")).status).toBe(404);
  });
});
