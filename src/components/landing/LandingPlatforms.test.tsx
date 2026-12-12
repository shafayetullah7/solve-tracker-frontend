import { cleanup, render, screen } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import { CATALOG_SLUGS } from "../../lib/platforms/platform-slugs";
import { LandingPlatforms } from "./LandingPlatforms";

afterEach(cleanup);

describe("LandingPlatforms", () => {
  test("lists every supported judge up front, alphabetically, with no toggle", () => {
    render(() => <LandingPlatforms />);
    expect(screen.getByRole("heading", { name: "Coding platforms" })).toBeInTheDocument();
    const items = screen.getByRole("list", { name: "Supported judges" }).children;
    expect(items).toHaveLength(CATALOG_SLUGS.length);
    expect(items[0]).toHaveTextContent("Aizu Online Judge");
    expect(screen.getByRole("link", { name: /LeetCode.*opens in a new tab/ })).toHaveAttribute("href", "https://leetcode.com");
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByText(/Any HTTPS problem link works too/)).toBeInTheDocument();
  });
});
