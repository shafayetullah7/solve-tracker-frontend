#!/usr/bin/env node
/**
 * SSR-2 smoke checks — session-neutral HTML, no secrets.
 * Expects `pnpm start` on BASE_URL. VITE_API_BASE_URL must match the value baked into the build.
 */
import { LANDING_HERO, LANDING_SEO } from "../src/components/landing/landing-copy.ts";

const base = process.env.BASE_URL ?? "http://127.0.0.1:3001";
const apiOrigin = (process.env.VITE_API_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");

const BOOTSTRAP_ID = 'id="practice-auth-bootstrap"';
function assertNoSecretsInHtml(html) {
  const blob = html.toLowerCase();
  if (/eyj[a-z0-9_-]+\.eyj/.test(blob)) {
    throw new Error("JWT-like string in HTML");
  }
  if (blob.includes("practice_access=") || blob.includes("practice_refresh=")) {
    throw new Error("cookie name=value in HTML");
  }
  if (blob.includes("__host-access") || blob.includes("__host-refresh")) {
    throw new Error("production cookie name in HTML");
  }
}

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok ${name}`);
  } catch (error) {
    console.error(`fail ${name}:`, error);
    process.exitCode = 1;
  }
}

await check("server reachable", async () => {
  try {
    const res = await fetch(`${base}/`);
    if (!res.ok && res.status >= 500) {
      throw new Error(`GET / returned ${res.status}`);
    }
  } catch (error) {
    throw new Error(
      `cannot reach ${base} (${error instanceof Error ? error.message : error}). ` +
        "Run `pnpm build && pnpm start` with VITE_API_BASE_URL set; free port 3001 first.",
    );
  }
});

await check("login HTML is session-neutral", async () => {
  const res = await fetch(`${base}/login`, { redirect: "manual" });
  const html = await res.text();
  if (html.includes(BOOTSTRAP_ID)) throw new Error("unexpected auth bootstrap");
  assertNoSecretsInHtml(html);
});

await check("login and register render Google sign-in", async () => {
  for (const [path, query] of [["/login", ""], ["/register", "?next=%2Fapp"]]) {
    const res = await fetch(`${base}${path}`, { redirect: "manual" });
    const html = await res.text();
    const href = `${apiOrigin}/auth/google${query}`;
    if (!res.ok || !html.includes(`href="${href}"`) || !html.includes("Continue with Google")) {
      throw new Error(`expected Google link ${href} in GET ${path} (HTTP ${res.status})`);
    }
  }
});

await check("protected HTML is a session-neutral loading shell", async () => {
  for (const path of [
    "/app",
    "/app/discover",
    "/account",
    "/app/problems",
    "/app/problems/new",
    "/app/learning/saved",
  "/app/learning/00000000-0000-4000-8000-000000000001/publication",
    "/app/learning/00000000-0000-4000-8000-000000000001/public-outline",
    "/app/learning/00000000-0000-4000-8000-000000000001/public-outline/edit",
    "/app/problems/00000000-0000-4000-8000-000000000001",
    "/app/problems/00000000-0000-4000-8000-000000000001/edit",
  ]) {
    const res = await fetch(`${base}${path}`, { redirect: "manual" });
    const html = await res.text();
    if (res.status !== 200 || res.headers.get("location")) {
      throw new Error(`expected 200 session-neutral ${path}, got ${res.status}`);
    }
    if (!html.includes('aria-label="Loading"')) {
      throw new Error(`expected loading shell in ${path}`);
    }
    if (html.includes(BOOTSTRAP_ID)) throw new Error(`auth bootstrap leaked in ${path}`);
    assertNoSecretsInHtml(html);
  }
});

await check("public and workspace people pages resolve on direct visits", async () => {
  for (const path of [
    "/u/example-user",
    "/u/example-user/topics/example-topic",
    "/app/u/example-user",
    "/app/u/example-user/topics/example-topic",
  ]) {
    const res = await fetch(`${base}${path}`, { redirect: "manual" });
    const html = await res.text();
    if (res.status !== 200 || res.headers.get("x-robots-tag") !== "noindex") {
      throw new Error(`expected a non-indexable page shell for ${path}, got HTTP ${res.status}`);
    }
    assertNoSecretsInHtml(html);
  }
});

await check("public list pages load without a session and stay noindex", async () => {
  for (const path of ["/starter-lists", "/starter-lists/binary-search", "/practice-lists", "/practice-lists/93ddf358-5ead-4a60-bc75-7a9a107139a8", "/learning-outlines", "/learning-outlines/93ddf358-5ead-4a60-bc75-7a9a107139a8", "/learning", "/learning/93ddf358-5ead-4a60-bc75-7a9a107139a8?lesson=93ddf358-5ead-4a60-bc75-7a9a107139a9"]) {
    const res = await fetch(`${base}${path}`, { redirect: "manual" });
    const html = await res.text();
    if (res.status !== 200 || res.headers.get("x-robots-tag") !== "noindex") {
      throw new Error(`expected public non-indexable HTML for ${path}, got HTTP ${res.status}`);
    }
    if (html.includes(BOOTSTRAP_ID)) throw new Error(`auth bootstrap leaked in ${path}`);
    assertNoSecretsInHtml(html);
  }
});

await check("anonymous GET / includes landing meta description", async () => {
  const res = await fetch(`${base}/`, { redirect: "manual" });
  const html = await res.text();
  if (!html.includes('name="description"')) {
    throw new Error('expected meta description on /');
  }
  if (!html.includes('id="landing-hero-heading"') || !html.includes(LANDING_HERO.title)) {
    throw new Error("expected current landing hero in SSR HTML");
  }
  if (!html.includes(LANDING_SEO.ogImagePath)) {
    throw new Error("expected og-image path in SSR HTML");
  }
  assertNoSecretsInHtml(html);
  if (html.includes(BOOTSTRAP_ID)) throw new Error("marketing must not contain an auth seed");
});

await check("non-indexable login sends noindex", async () => {
  const res = await fetch(`${base}/login`, { redirect: "manual" });
  if (res.headers.get("x-robots-tag") !== "noindex") throw new Error("expected noindex");
});

await check("HTML is private no-store and does not vary on cookies", async () => {
  const res = await fetch(`${base}/login`, { redirect: "manual" });
  const cc = res.headers.get("cache-control") ?? "";
  const vary = res.headers.get("vary") ?? "";
  if (!cc.includes("no-store")) {
    throw new Error(`expected no-store, got ${cc}`);
  }
  if (vary.toLowerCase().includes("cookie")) {
    throw new Error(`expected HTML not to vary on Cookie, got ${vary}`);
  }
});

if (process.exitCode) {
  process.exit(process.exitCode);
}