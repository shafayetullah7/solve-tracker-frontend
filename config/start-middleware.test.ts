import { describe, expect, test, vi } from "vitest";
import middleware from "./start-middleware";

const [, , cachePolicy, securityHeaders] = middleware;

describe("start-middleware cachePolicy", () => {
  test("adds no-store on HTML and does not vary on cookies", async () => {
    const next = vi.fn().mockResolvedValue(
      new Response("<html></html>", {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8", vary: "Cookie" },
      }),
    );
    const response = await cachePolicy(
      { request: new Request("http://localhost:3001/") } as never,
      next,
    );
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(response.headers.get("Vary")).toBeNull();
  });

  test("adds baseline security headers on HTML", async () => {
    const next = vi.fn().mockResolvedValue(
      new Response("<html></html>", {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
    );
    const response = await securityHeaders(
      { request: new Request("http://localhost:3001/"), nonce: "abc" } as never,
      next,
    );
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
  });

  test("leaves non-HTML responses unchanged", async () => {
    const body = new Response("{}", {
      status: 200,
      headers: { "content-type": "application/json" },
    });
    const next = vi.fn().mockResolvedValue(body);
    const response = await cachePolicy(
      { request: new Request("http://localhost:3001/health") } as never,
      next,
    );
    expect(response.headers.get("Cache-Control")).toBeNull();
    expect(response).toBe(body);
  });
});
