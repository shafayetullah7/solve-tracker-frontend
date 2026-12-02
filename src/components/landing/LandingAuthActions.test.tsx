import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import { LandingAuthActions } from "./LandingAuthActions";
import { LandingTestAuth, landingAuthStub } from "./landing-test-auth";

afterEach(cleanup);

describe("LandingAuthActions header modes", () => {
  test("keeps register in the mobile primary slot and sign-in in the menu", () => {
    render(() => (
      <LandingTestAuth value={landingAuthStub({ status: () => "anonymous" })}>
        <LandingAuthActions placement="header" headerMode="primary" />
        <LandingAuthActions placement="header" headerMode="secondary" />
      </LandingTestAuth>
    ));
    expect(screen.getAllByRole("link", { name: "Register" })).toHaveLength(1);
    expect(screen.getAllByRole("link", { name: "Sign in" })).toHaveLength(1);
  });

  test("authenticated mobile navigation only exposes the workspace action", () => {
    render(() => (
      <LandingTestAuth value={landingAuthStub({ status: () => "authenticated" })}>
        <LandingAuthActions placement="header" headerMode="primary" />
        <LandingAuthActions placement="header" headerMode="secondary" />
      </LandingTestAuth>
    ));
    expect(screen.getAllByRole("link", { name: "Workspace" })).toHaveLength(1);
    expect(screen.queryByRole("link", { name: "Register" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });
});
