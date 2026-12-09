import { describe, expect, test } from "vitest";
import { buildNavItems, SIDEBAR_LABELS } from "./app-sidebar-nav";

describe("buildNavItems", () => {
  test("includes Discover even when learning is disabled", () => {
    const items = buildNavItems(false, "Discover");
    expect(items.map((item) => item.label)).toEqual([
      SIDEBAR_LABELS.overview,
      SIDEBAR_LABELS.problems,
      SIDEBAR_LABELS.topics,
      "Discover",
      SIDEBAR_LABELS.profile,
    ]);
  });

  test("inserts Study guides after Overview when learning enabled", () => {
    const items = buildNavItems(true, "Discover");
    expect(items.map((item) => item.label)).toEqual([
      SIDEBAR_LABELS.overview,
      SIDEBAR_LABELS.studyGuides,
      SIDEBAR_LABELS.problems,
      SIDEBAR_LABELS.topics,
      "Discover",
      SIDEBAR_LABELS.profile,
    ]);
  });
});
