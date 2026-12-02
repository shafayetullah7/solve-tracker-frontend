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
    expect(screen.getByRole("img", { name: "AtCoder" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("img", { name: "SPOJ" })).toBeInTheDocument());
    expect(listPlatforms).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("link", { name: /LeetCode/i })).toHaveAttribute("href", "https://leetcode.com");
  });
  test("retains platform fallback and lets visitors retry after network failure", async () => {
    const listPlatforms = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(landingPlatformListFixture);
    render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    await waitFor(() => expect(screen.getByText(/couldn't refresh the full platform list/i)).toBeInTheDocument());
    expect(screen.getByRole("img", { name: "AtCoder" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByRole("img", { name: "SPOJ" })).toBeInTheDocument());
    expect(listPlatforms).toHaveBeenCalledTimes(2);
  });
});
