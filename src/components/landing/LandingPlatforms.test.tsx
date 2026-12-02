import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { PlatformListResponse } from "../../lib/api/modules/platforms.api";
import { LandingPlatforms } from "./LandingPlatforms";
import { landingPlatformListFixture } from "./landing-platforms-fixture";
import { LandingTestAuth } from "./landing-test-auth";

afterEach(cleanup);

describe("LandingPlatforms", () => {
  test("renders four featured judges without making an API request or shifting the grid", async () => {
    const listPlatforms = vi.fn().mockResolvedValue(landingPlatformListFixture);
    render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    expect(screen.getByRole("heading", { name: "Coding platforms" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /AtCoder.*opens in a new tab/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeNull();
    expect(screen.getByRole("list", { name: "" }).children).toHaveLength(4);
    expect(listPlatforms).not.toHaveBeenCalled();
  });

  test("loads complete catalog only on request and caches it when collapsed", async () => {
    const listPlatforms = vi.fn().mockResolvedValue(landingPlatformListFixture);
    render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    const toggle = screen.getByRole("button", { name: "Show all platforms" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    await waitFor(() => expect(toggle).toHaveAttribute("aria-expanded", "true"));
    expect(listPlatforms).toHaveBeenCalledTimes(1);
    expect(listPlatforms.mock.calls[0]?.[0]).toBeInstanceOf(AbortSignal);
    await waitFor(() => expect(screen.getByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Show featured platforms" }));
    await waitFor(() => expect(screen.queryByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Show all platforms" }));
    await waitFor(() => expect(screen.getByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeInTheDocument());
    expect(listPlatforms).toHaveBeenCalledTimes(1);
  });

  test("keeps featured platforms visible and retries after a catalog failure", async () => {
    const listPlatforms = vi.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(landingPlatformListFixture);
    render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    fireEvent.click(screen.getByRole("button", { name: "Show all platforms" }));
    await waitFor(() => expect(screen.getByText(/couldn't refresh the full platform list/i)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /AtCoder.*opens in a new tab/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(screen.getByRole("link", { name: /SPOJ.*opens in a new tab/ })).toBeInTheDocument());
    expect(listPlatforms).toHaveBeenCalledTimes(2);
  });

  test("aborts active catalog fetch on disposal and ignores late resolution", async () => {
    let resolve!: (value: PlatformListResponse) => void;
    const listPlatforms = vi.fn((_signal?: AbortSignal) => new Promise<PlatformListResponse>((done) => { resolve = done; }));
    const view = render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    fireEvent.click(screen.getByRole("button", { name: "Show all platforms" }));
    const signal = listPlatforms.mock.calls[0]?.[0] as AbortSignal | undefined;
    expect(signal).toBeDefined();
    expect(signal?.aborted).toBe(false);
    view.unmount();
    expect(signal?.aborted).toBe(true);
    resolve(landingPlatformListFixture);
  });

  test("retains featured judges when the complete catalog is empty", async () => {
    const listPlatforms = vi.fn().mockResolvedValue({ items: [] });
    render(() => <LandingTestAuth><LandingPlatforms listPlatforms={listPlatforms} /></LandingTestAuth>);
    fireEvent.click(screen.getByRole("button", { name: "Show all platforms" }));
    await waitFor(() => expect(screen.getByText(/full platform list is empty/i)).toBeInTheDocument());
    expect(screen.getByRole("link", { name: /AtCoder.*opens in a new tab/ })).toBeInTheDocument();
  });
});
