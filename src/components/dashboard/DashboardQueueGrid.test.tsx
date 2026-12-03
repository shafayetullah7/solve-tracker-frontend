import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import type { ProblemResponse } from "../../lib/api/modules/problems.api";
import { DashboardQueueGrid } from "./DashboardQueueGrid";

afterEach(cleanup);

const problem: ProblemResponse = {
  id: "22222222-2222-4222-8222-222222222222",
  title: "Two Sum",
  url: "https://leetcode.com/problems/two-sum/",
  platformSlug: "leetcode",
  platformProblemId: null,
  difficulty: null,
  rating: null,
  notes: null,
  status: "unsolved" as const,
  solvedAt: null,
  topics: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("DashboardQueueGrid", () => {
  test("renders two recent history columns without repeating the focus queue", () => {
    const view = render(() => (
      <DashboardQueueGrid
        status="ready"
        recentAdded={[problem]}
        recentSolved={[]}
      />
    ));
    expect(view.queryByRole("heading", { name: "Pick up next" })).not.toBeInTheDocument();
    expect(view.container.querySelector(".md\\:grid-cols-2")).toBeInTheDocument();
    expect(view.getByRole("heading", { name: "Recently added" })).toBeInTheDocument();
    expect(view.getByRole("heading", { name: "Recently solved" })).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Two Sum" })).toHaveAttribute(
      "href",
      "/app/problems/22222222-2222-4222-8222-222222222222",
    );
  });

  test("shows error alert when previews fail", () => {
    const view = render(() => (
      <DashboardQueueGrid
        status="error"
        recentAdded={[]}
        recentSolved={[]}
        errorMessage="Network error"
      />
    ));
    expect(view.getByRole("alert")).toHaveTextContent("Network error");
  });
});