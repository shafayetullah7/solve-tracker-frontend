import { describe, expect, test } from "vitest";
import { apiBaseUrl, apiUrl, resolveApiOrigin } from "./api-origin";

describe("resolveApiOrigin", () => {
  test("accepts a bare origin", () => {
    expect(resolveApiOrigin("http://localhost:3000")).toBe("http://localhost:3000");
    expect(resolveApiOrigin("https://practice-api.aponika.com")).toBe(
      "https://practice-api.aponika.com",
    );
  });

  test("rejects missing values and origins with a path", () => {
    expect(() => resolveApiOrigin(undefined)).toThrow(
      /VITE_API_BASE_URL must be an explicit/,
    );
    expect(() => resolveApiOrigin("http://localhost:3000/api")).toThrow(
      /without credentials, path/,
    );
  });
});

describe("apiUrl", () => {
  test("prefixes the configured origin and omits the /api segment", () => {
    expect(apiBaseUrl()).toBe("http://localhost:3000");
    expect(apiUrl("/auth/session")).toBe("http://localhost:3000/auth/session");
    expect(apiUrl("/items", { q: "a & b", omitted: undefined, tag: ["x", "y"] })).toBe(
      "http://localhost:3000/items?q=a+%26+b&tag=x&tag=y",
    );
  });
});
