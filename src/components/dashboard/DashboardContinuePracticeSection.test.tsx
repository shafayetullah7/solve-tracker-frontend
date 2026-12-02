import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { ProblemResponse } from "../../lib/api/modules/problems.api";
import { DashboardContinuePracticeSection } from "./DashboardContinuePracticeSection";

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
  status: "unsolved",
  solvedAt: null,
  topics: [],
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

describe("DashboardContinuePracticeSection", () => {
  test("shows only one actionable unsolved problem", () => {
    const view = render(() => (
      <DashboardContinuePracticeSection status="ready" problems={[problem, { ...problem, id: "33333333-3333-4333-8333-333333333333", title: "Other problem" }]} />
    ));
    expect(view.getByRole("heading", { name: "Continue practising" })).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Two Sum" })).toHaveAttribute(
      "href",
      "/app/problems/22222222-2222-4222-8222-222222222222",
    );
    expect(view.queryByRole("link", { name: "Other problem" })).not.toBeInTheDocument();
    expect(view.getByRole("link", { name: "All unsolved" })).toBeInTheDocument();
  });

  test("empty queue offers an add problem action", () => {
    const view = render(() => <DashboardContinuePracticeSection status="ready" problems={[]} />);
    expect(view.getByText("No unsolved problems in your queue.")).toBeInTheDocument();
    expect(view.getByRole("link", { name: "Add a problem" })).toHaveAttribute("href", "/app/problems/new");
  });

  test("preserves independent error and retry state", async () => {
    const onRetry = vi.fn();
    const view = render(() => (
      <DashboardContinuePracticeSection status="error" problems={[]} errorMessage="Network unavailable" onRetry={onRetry} />
    ));
    expect(view.getByRole("alert")).toHaveTextContent("Network unavailable");
    await fireEvent.click(view.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
