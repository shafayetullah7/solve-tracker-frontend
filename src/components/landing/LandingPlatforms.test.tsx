import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import { LandingPlatforms } from "./LandingPlatforms";
import { landingPlatformListFixture } from "./landing-platforms-fixture";
import { LandingTestAuth } from "./landing-test-auth";

afterEach(cleanup);
describe("LandingPlatforms", () => {
  test("renders representative platforms immediately and enhances from API", async () => {
    const listPlatforms = vi.fn().mockResolvedValue(landingPlatformListFixture);
    render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    expect(screen.getByRole("heading", { name: "Coding platforms" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /AtCoder.*opens in a new tab/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeInTheDocument());
    expect(screen.queryByRole("img", { name: "AtCoder" })).toBeNull();
    expect(listPlatforms).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /LeetCode.*opens in a new tab/ })).toHaveAttribute("href", "https://leetcode.com");
  });
  test("retains platform fallback and lets visitors retry after network failure", async () => {
    const listPlatforms = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(landingPlatformListFixture);
    render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    await waitFor(() => expect(screen.getByText(/couldn't refresh the full platform list/i)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /AtCoder.*opens in a new tab/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeInTheDocument());
    expect(listPlatforms).toHaveBeenCalledTimes(2);
  });
});
