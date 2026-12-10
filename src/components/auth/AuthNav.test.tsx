import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import { AuthNav } from "./AuthNav";
import { landingAuthStub, LandingTestAuth } from "../landing/landing-test-auth";

afterEach(cleanup);

describe("AuthNav", () => {
  test("shows register and sign-in links for anonymous visitors", () => {
    render(() => <LandingTestAuth><AuthNav /></LandingTestAuth>);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register");
  });
  test("shows workspace instead of auth links for authenticated visitors", () => {
    render(() => <LandingTestAuth value={landingAuthStub({ status: () => "authenticated" })}><AuthNav /></LandingTestAuth>);
    expect(screen.getByRole("link", { name: "Workspace" })).toHaveAttribute("href", "/app");
    expect(screen.queryByRole("link", { name: "Register" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });
  test("keeps sign in in the compact header and registration in the menu", () => {
    const compact = render(() => <LandingTestAuth><AuthNav mode="compact" /></LandingTestAuth>);
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("link", { name: "Register" })).toBeNull();
    compact.unmount();

    render(() => <LandingTestAuth><AuthNav mode="menu" /></LandingTestAuth>);
    expect(screen.getByRole("link", { name: "Register" })).toHaveAttribute("href", "/register");
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });
  test("keeps pending or unavailable sessions distinct from anonymous", () => {

    const checking = render(() => <LandingTestAuth value={landingAuthStub({ status: () => "checking" })}><AuthNav /></LandingTestAuth>);
    expect(screen.getByRole("link", { name: "Explore features" })).toHaveAttribute("href", "/#landing-features-heading");
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    checking.unmount();
    render(() => <LandingTestAuth value={landingAuthStub({ status: () => "unavailable" })}><AuthNav /></LandingTestAuth>);
    expect(screen.queryByRole("button", { name: "Retry session" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Register" })).toBeNull();
  });
});
