import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import { LandingAuthActions } from "./LandingAuthActions";
import { LandingTestAuth } from "./landing-test-auth";

afterEach(cleanup);

describe("LandingAuthActions", () => {
  test("keeps a sign-in link by the hero action and a single footer action", () => {
    render(() => (
      <LandingTestAuth>
        <LandingAuthActions placement="hero" />
        <LandingAuthActions placement="footer" />
      </LandingTestAuth>
    ));
    expect(screen.getAllByRole("link", { name: "Create account" })).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "Sign in" })).toHaveLength(1);
  });
});
