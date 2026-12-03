import { render } from "@solidjs/testing-library";
import { describe, expect, test } from "vitest";
import { DashboardPlatformGrid } from "./DashboardPlatformGrid";

describe("DashboardPlatformGrid insights", () => {
  test("ranks active platforms and shows exact saved-problem counts", () => {
    const view = render(() => (
      <DashboardPlatformGrid platforms={[
        {slug:"leetcode", name:"LeetCode", total:2, solved:1, unsolved:1},
        {slug:"other", name:"Other", total:0, solved:0, unsolved:0},
        {slug:"codeforces", name:"Codeforces", total:7, solved:2, unsolved:5},
      ]} />
    ));
    const cards = view.getAllByRole("listitem");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("Codeforces");
    expect(cards[0]).toHaveTextContent("2 of 7 solved");
    expect(cards[0]).toHaveTextContent("5 remaining");
    expect(view.queryByText("Other")).not.toBeInTheDocument();
  });
});

describe("DashboardPlatformGrid readOnly", () => {
  test("omits library links when readOnly", () => {
    const { container } = render(() => (
      <DashboardPlatformGrid
        readOnly
        platforms={[
          {
            slug: "leetcode",
            name: "LeetCode",
            total: 2,
            solved: 1,
            unsolved: 1,
          },
        ]}
      />
    ));
    expect(container.innerHTML).not.toContain("/app/problems");
  });
});