import { cleanup, fireEvent, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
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
    expect(screen.getByRole("link", { name: "Open workspace" })).toHaveAttribute("href", "/app");
    expect(screen.queryByRole("link", { name: "Register" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
  });
  test("keeps pending or unavailable sessions distinct from anonymous", () => {
    const retryBootstrap = vi.fn().mockResolvedValue(undefined);
    const checking = render(() => <LandingTestAuth value={landingAuthStub({ status: () => "checking" })}><AuthNav /></LandingTestAuth>);
    expect(screen.getByRole("link", { name: "Explore features" })).toHaveAttribute("href", "/#landing-features-heading");
    expect(screen.queryByRole("link", { name: "Sign in" })).toBeNull();
    checking.unmount();
    render(() => <LandingTestAuth value={landingAuthStub({ status: () => "unavailable", retryBootstrap })}><AuthNav /></LandingTestAuth>);
    fireEvent.click(screen.getByRole("button", { name: "Retry session" }));
    expect(retryBootstrap).toHaveBeenCalledTimes(1);
  });
});
