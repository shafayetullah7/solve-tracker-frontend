import { describe, expect, test } from "vitest";
import { apiUrl } from "../api/api-origin";
import {
  googleOAuthLinkHref,
  googleOAuthStartHref,
} from "./google-oauth";

describe("google-oauth", () => {
  test("googleOAuthStartHref with safe next", () => {
    expect(googleOAuthStartHref("/app")).toBe(apiUrl("/auth/google", { next: "/app" }));
    expect(googleOAuthStartHref("/login")).toBe(apiUrl("/auth/google"));
    expect(googleOAuthStartHref()).toBe(apiUrl("/auth/google"));
  });

  test("googleOAuthLinkHref includes mode=link", () => {
    expect(googleOAuthLinkHref()).toBe(
      apiUrl("/auth/google", { mode: "link", next: "/app/profile" }),
    );
  });

});