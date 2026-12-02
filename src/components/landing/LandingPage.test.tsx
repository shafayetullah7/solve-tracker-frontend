import { cleanup, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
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
    await waitFor(() => expect(screen.getByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeInTheDocument());
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ path: "/platforms", recoverAuth: false }));
  });
  test("authenticated landing offers workspace, never registration or sign-in", () => {
    render(() => <LandingTestAuth value={landingAuthStub({ status: () => "authenticated" })}><LandingPage /></LandingTestAuth>);
    expect(screen.getAllByRole("link", { name: "Open workspace" }).length).toBe(2);
    expect(screen.queryByRole("link", { name: /create account/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /sign in/i })).toBeNull();
    expect(screen.getByText("Continue your learning")).toBeInTheDocument();
  });
});
