import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { createSignal } from "solid-js";
import type { AuthStatus } from "../../lib/auth/context";
import { LANDING_HERO, LANDING_PREVIEW_ARIA } from "./landing-copy";
import { LandingPage } from "./LandingPage";
import { landingPlatformListFixture } from "./landing-platforms-fixture";
import { LandingTestAuth, landingAuthStub } from "./landing-test-auth";

afterEach(cleanup);
describe("LandingPage", () => {
  test("anonymous landing presents guide preview, guest actions and supported platforms", async () => {
    const request = vi.fn().mockResolvedValue(landingPlatformListFixture);
    render(() => <LandingTestAuth value={landingAuthStub({
      productClient: { request } as ReturnType<typeof landingAuthStub>["productClient"],
    })}><LandingPage /></LandingTestAuth>);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(LANDING_HERO.title);
    expect(screen.getAllByRole("link", { name: /create account/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link", { name: /sign in/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole("region", { name: LANDING_PREVIEW_ARIA })).toBeInTheDocument();
    expect(screen.getByRole("progressbar", { name: "Example guide progress" })).toHaveAttribute("aria-valuenow", "3");
    expect(screen.getByText("Embedded Rust foundations")).toBeInTheDocument();
    expect(screen.getByText(/Ownership and memory/)).toBeInTheDocument();
    expect(screen.getByText(/Peripherals and GPIO/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Coding problem library" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Your learning, your choice" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Privacy & sharing" })).toHaveAttribute("href", "#landing-privacy-heading");
    expect(screen.queryByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeNull();
    expect(request).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Show all platforms" }));
    await waitFor(() => expect(screen.getByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeInTheDocument());
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ path: "/platforms", recoverAuth: false, signal: expect.any(AbortSignal) }));
  });
  test("authenticated landing offers workspace, never registration or sign-in", () => {
    render(() => <LandingTestAuth value={landingAuthStub({ status: () => "authenticated" })}><LandingPage /></LandingTestAuth>);
    expect(screen.getAllByRole("link", { name: "Open workspace" }).length).toBe(2);
    expect(screen.queryByRole("link", { name: /create account/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
    expect(screen.getByText("Continue your learning")).toBeInTheDocument();
  });
  test("updates mounted landing CTAs when the session resolves or becomes unavailable", async () => {
    const [status, setStatus] = createSignal<AuthStatus>("checking");
    const retryBootstrap = vi.fn().mockResolvedValue(undefined);
    render(() => (
      <LandingTestAuth value={landingAuthStub({ status, retryBootstrap })}>
        <LandingPage />
      </LandingTestAuth>
    ));
    expect(screen.getByText("Checking your session…")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /create account/i })).toBeNull();
    setStatus("authenticated");
    await waitFor(() => expect(screen.getAllByRole("link", { name: "Open workspace" })).toHaveLength(2));
    expect(screen.getByText("Continue your learning")).toBeInTheDocument();
    setStatus("anonymous");
    await waitFor(() => expect(screen.getAllByRole("link", { name: "Create account" })).toHaveLength(2));
    setStatus("unavailable");
    await waitFor(() => expect(screen.getAllByRole("button", { name: "Retry session" })).toHaveLength(1));
    expect(screen.queryByRole("link", { name: /create account/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry session" }));
    expect(retryBootstrap).toHaveBeenCalledTimes(1);
  });
});
