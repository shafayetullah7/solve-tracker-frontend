import { describe, expect, test } from "vitest";
import {
  googleOAuthLinkHref,
  googleOAuthStartHref,
} from "./google-oauth";

describe("google-oauth", () => {
  test("googleOAuthStartHref with safe next", () => {
    expect(googleOAuthStartHref("/app")).toBe("/api/auth/google?next=%2Fapp");
    expect(googleOAuthStartHref("/login")).toBe("/api/auth/google");
    expect(googleOAuthStartHref()).toBe("/api/auth/google");
  });

  test("googleOAuthLinkHref includes mode=link", () => {
    expect(googleOAuthLinkHref()).toBe(
      "/api/auth/google?mode=link&next=%2Fapp%2Fprofile",
    );
  });

});