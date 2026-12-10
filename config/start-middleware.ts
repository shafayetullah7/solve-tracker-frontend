import { randomUUID } from "node:crypto";
import type { StartMiddleware } from "@solidjs/vite-plugin";
import {
  buildContentSecurityPolicy,
  nodeCspEnabled,
  scriptNonce,
} from "./node-csp.ts";
import { seoDocuments } from "./seo-middleware.ts";

/** Seed CSP nonce before SSR when Node owns CSP (see docs/DEPLOY.md). */
const assignCspNonce: StartMiddleware = async (event, next) => {
  if (nodeCspEnabled()) {
    event.nonce ??= randomUUID();
  }
  return next();
};

const cachePolicy: StartMiddleware = async (_event, next) => {
  const response = await next();
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  const vary = headers.get("Vary");
  if (vary) {
    const parts = vary.split(",").map((part) => part.trim()).filter((part) => part.toLowerCase() !== "cookie");
    if (parts.length > 0) headers.set("Vary", parts.join(", "));
    else headers.delete("Vary");
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

const securityHeaders: StartMiddleware = async (event, next) => {
  const response = await next();
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) {
    return response;
  }
  const headers = new Headers(response.headers);
  if (new URL(event.request.url).pathname !== "/") {
    headers.set("X-Robots-Tag", "noindex");
  }
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  const nonceValue = scriptNonce(event.nonce ?? undefined);
  if (nodeCspEnabled() && nonceValue) {
    headers.set("Content-Security-Policy", buildContentSecurityPolicy(nonceValue));
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

const starterListRedirect: StartMiddleware = async (event, next) => {
  if (!["GET", "HEAD"].includes(event.request.method)) return next();
  const { pathname } = new URL(event.request.url);
  const slug = /^\/discover\/lists\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(pathname)?.[1];
  if (!slug && pathname !== "/discover" && pathname !== "/discover/") return next();
  return new Response(null, {
    status: 308,
    headers: { Location: slug ? `/starter-lists/${slug}` : "/starter-lists" },
  });
};

export default [
  seoDocuments,
  assignCspNonce,
  cachePolicy,
  securityHeaders,
  starterListRedirect,
] satisfies StartMiddleware[];
