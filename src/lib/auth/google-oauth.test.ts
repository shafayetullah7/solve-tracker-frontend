import { describe, expect, test } from "vitest";
import {
  googleOAuthLinkHref,
  googleOAuthStartHref,
} from "./google-oauth";

describe("google-oauth", () => {
  test("googleOAuthStartHref with safe next", () => {
    expect(googleOAuthStartHref("/app")).toBe("http://localhost:3000/auth/google?next=%2Fapp");
    expect(googleOAuthStartHref("/login")).toBe("http://localhost:3000/auth/google");
    expect(googleOAuthStartHref()).toBe("http://localhost:3000/auth/google");
  });

  test("googleOAuthLinkHref includes mode=link", () => {
    expect(googleOAuthLinkHref()).toBe(
      "http://localhost:3000/auth/google?mode=link&next=%2Fapp%2Fprofile",
    );
  });

});