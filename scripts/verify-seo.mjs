#!/usr/bin/env node
/**
 * Verify SEO using real HTTP responses from a running production build.
 * BASE_URL targets the server, while VITE_PUBLIC_SITE_URL (or SEO_PUBLIC_ORIGIN)
 * must match the trusted public origin embedded in that build.
 */
import assert from "node:assert/strict";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3001";
const configured = process.env.SEO_PUBLIC_ORIGIN ?? process.env.VITE_PUBLIC_SITE_URL;
let failures = 0;
let completed = 0;

function validateOrigin(raw) {
  assert.ok(raw, "Provide VITE_PUBLIC_SITE_URL or SEO_PUBLIC_ORIGIN");
  const url = new URL(raw);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  assert.ok(url.protocol === "https:" || (local && url.protocol === "http:"), "Expected HTTPS public origin");
  assert.ok(!url.username && !url.password && url.pathname === "/" && !url.search && !url.hash,
    "Public origin must contain only scheme, host and optional port");
  return url.origin;
}

function attributes(tag) {
  const result = new Map();
  const pattern = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g;
  for (const match of tag.matchAll(pattern))
    result.set(match[1].toLowerCase(), match[2] ?? match[3] ?? match[4]);
  return result;
}

function findTag(html, tag, attr, value) {
  const elements = [...html.matchAll(new RegExp("<" + tag + "\\b[^>]*>", "gi"))]
    .map(match => attributes(match[0]))
    .filter(item => item.get(attr)?.toLowerCase() === value.toLowerCase());
  assert.equal(elements.length, 1,
    "Expected one " + tag + "[" + attr + "=" + value + "], got " + elements.length);
  return elements[0];
}

function meta(html, attr, name) {
  const content = findTag(html, "meta", attr, name).get("content");
  assert.ok(content, "Missing content for " + name);
  return content;
}

function expectedUrl(value, name, origin, pathname) {
  const url = new URL(value);
  assert.equal(url.href, origin + pathname, name + " absolute URL mismatch");
}

async function get(path, method = "GET") {
  return fetch(new URL(path, base), { method, redirect: "manual",
    signal: AbortSignal.timeout(10000) });
}

function expectStatus(response, code, path) {
  assert.equal(response.status, code,
    path + ": expected HTTP " + code + ", got " + response.status);
}

function hasHeader(response, key, value) {
  assert.ok((response.headers.get(key) ?? "").toLowerCase().includes(value.toLowerCase()),
    key + " missing " + value + " (got " + response.headers.get(key) + ")");
}

function assertNoindex(response, html, path) {
  const header = (response.headers.get("x-robots-tag") ?? "").toLowerCase();
  const declared = [...html.matchAll(/<meta\b[^>]*>/gi)]
    .map(match => attributes(match[0]))
    .filter(item => item.get("name")?.toLowerCase() === "robots")
    .some(item => item.get("content")?.toLowerCase().includes("noindex"));
  assert.ok(header.includes("noindex") || declared, path + " missing noindex");
}

async function check(label, fn) {
  completed++;
  try {
    await fn();
    console.log("PASS " + label);
  } catch (error) {
    failures++;
    console.error("FAIL " + label + ": " + (error?.message ?? error));
  }
}

let origin;
try {
  origin = validateOrigin(configured);
  const target = new URL(base);
  assert.ok(["http:", "https:"].includes(target.protocol));
  assert.ok(!target.username && !target.password && target.pathname === "/" && !target.search && !target.hash,
    "BASE_URL must be a plain server origin");
} catch (error) {
  console.error("FAIL verifier configuration: " + (error?.message ?? error));
  process.exit(1);
}

let html;
await check("homepage 200 and meaningful server-rendered HTML", async () => {
  const res = await get("/");
  expectStatus(res, 200, "/");
  hasHeader(res, "content-type", "text/html");
  assert.ok(!res.headers.get("x-robots-tag")?.includes("noindex"), "Homepage is noindex");
  html = await res.text();
  assert.match(html, /<html\b[^>]*\blang=["']en["']/i);
  assert.match(html, /<h1\b/i);
  assert.match(html, /Learn deeply\. Practice deliberately\./);
});

await check("unique title, description, robots and canonical", () => {
  assert.ok(html, "Homepage HTML unavailable");
  const titles = [...html.matchAll(/<title(?:\s[^>]*)?>([^<]*)<\/title>/gi)];
  assert.equal(titles.length, 1, "Expected a single title tag; found " + titles.length);
  assert.equal(titles[0][1].trim(), "Practice — Learn, track, and solve");
  assert.ok(meta(html, "name", "description").length >= 50);
  assert.equal(meta(html, "name", "robots").toLowerCase(), "index, follow");
  expectedUrl(findTag(html, "link", "rel", "canonical").get("href"),
    "Canonical", origin, "/");
});

await check("Open Graph and Twitter card match public origin", () => {
  assert.ok(html, "Homepage HTML unavailable");
  assert.equal(meta(html, "property", "og:type"), "website");
  assert.equal(meta(html, "property", "og:site_name"), "Practice");
  assert.equal(meta(html, "property", "og:title"), "Practice — Learn, track, and solve");
  assert.equal(meta(html, "property", "og:description"), meta(html, "name", "description"));
  expectedUrl(meta(html, "property", "og:url"), "OG URL", origin, "/");
  expectedUrl(meta(html, "property", "og:image"), "OG image", origin, "/og-image.jpg");
  assert.equal(meta(html, "property", "og:image:width"), "1280");
  assert.equal(meta(html, "property", "og:image:height"), "720");
  assert.ok(meta(html, "property", "og:image:alt").length > 10);
  assert.equal(meta(html, "name", "twitter:card"), "summary_large_image");
  assert.equal(meta(html, "name", "twitter:title"), meta(html, "property", "og:title"));
  assert.equal(meta(html, "name", "twitter:description"), meta(html, "name", "description"));
  assert.equal(meta(html, "name", "twitter:image"), meta(html, "property", "og:image"));
  assert.ok(meta(html, "name", "twitter:image:alt").length > 10);
});

await check("single valid WebApplication JSON-LD", () => {
  assert.ok(html, "Homepage HTML unavailable");
  const blocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(match => attributes(match[1]).get("type") === "application/ld+json");
  assert.equal(blocks.length, 1, "Expected one JSON-LD block");
  const schema = JSON.parse(blocks[0][2]);
  assert.equal(schema["@context"], "https://schema.org");
  assert.equal(schema["@type"], "WebApplication");
  assert.equal(schema.name, "Practice");
  assert.equal(schema.description, meta(html, "name", "description"));
  assert.equal(schema.url, origin + "/");
  assert.equal(schema.image, origin + "/og-image.jpg");
  assert.equal(schema.applicationCategory, "EducationalApplication");
});

await check("Open Graph image returns JPEG", async () => {
  const res = await get("/og-image.jpg");
  expectStatus(res, 200, "/og-image.jpg");
  hasHeader(res, "content-type", "image/jpeg");
  assert.ok((await res.arrayBuffer()).byteLength > 1000, "Image too small");
});

await check("robots.txt declares one trusted sitemap", async () => {
  const res = await get("/robots.txt");
  expectStatus(res, 200, "/robots.txt");
  hasHeader(res, "content-type", "text/plain");
  hasHeader(res, "cache-control", "public");
  assert.equal(await res.text(),
    "User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: " + origin + "/sitemap.xml\n");
});

await check("sitemap.xml contains only the canonical homepage", async () => {
  const res = await get("/sitemap.xml");
  expectStatus(res, 200, "/sitemap.xml");
  hasHeader(res, "content-type", "application/xml");
  const xml = await res.text();
  assert.match(xml, /<urlset\b[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
  assert.deepEqual([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x => x[1]), [origin + "/"]);
  assert.equal((xml.match(/<url>/g) ?? []).length, 1);
});

await check("GET/HEAD robots and sitemap headers agree", async () => {
  for (const path of ["/robots.txt", "/sitemap.xml"]) {
    const actual = await get(path);
    const head = await get(path, "HEAD");
    expectStatus(head, 200, "HEAD " + path);
    for (const name of ["content-type", "cache-control"])
      assert.equal(head.headers.get(name), actual.headers.get(name));
    assert.equal(await head.text(), "");
  }
});

await check("SEO documents disallow POST", async () => {
  for (const path of ["/robots.txt", "/sitemap.xml"]) {
    const res = await get(path, "POST");
    expectStatus(res, 405, "POST " + path);
    assert.equal(res.headers.get("allow"), "GET, HEAD");
  }
});

await check("auth pages are noindex and not shared-cacheable", async () => {
  for (const path of ["/login", "/register"]) {
    const res = await get(path);
    expectStatus(res, 200, path);
    hasHeader(res, "content-type", "text/html");
    const markup = await res.text();
    assertNoindex(res, markup, path);
    hasHeader(res, "cache-control", "no-store");
    assert.ok(!(res.headers.get("vary") ?? "").toLowerCase().includes("cookie"), path + " varies on Cookie");
    assert.ok(!markup.includes('id="practice-auth-bootstrap"'), "Auth bootstrap leaked");
  }
});

await check("anonymous private workspace is session-neutral", async () => {
  const res = await get("/app");
  expectStatus(res, 200, "/app");
  assert.equal(res.headers.get("location"), null);
  const markup = await res.text();
  assert.ok(markup.includes('aria-label="Loading"'), "expected loading shell");
  assert.ok(!markup.includes('id="practice-auth-bootstrap"'), "auth bootstrap leaked");
});

await check("unknown public path gives 404 and noindex", async () => {
  const path = "/seo-verification-unmatched-route";
  const res = await get(path);
  expectStatus(res, 404, path);
  hasHeader(res, "content-type", "text/html");
  const markup = await res.text();
  assertNoindex(res, markup, path);
  assert.ok(!markup.includes("Learn deeply. Practice deliberately."));
});

console.log("SEO verification: " + (completed - failures) + "/" + completed + " checks passed");
if (failures) process.exitCode = 1;
