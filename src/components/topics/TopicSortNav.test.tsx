import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { afterEach, describe, expect, test } from "vitest";
import { TopicSortNav } from "./TopicSortNav";
import type { DashboardTopicSortMode } from "../../lib/dashboard/sort-dashboard-topics";

afterEach(cleanup);

describe("TopicSortNav", () => {
  test("uses explicit pressed states and changes a single local sort preference", () => {
    function Preview() {
      const [sort, setSort] = createSignal<DashboardTopicSortMode>("default");
      return <TopicSortNav value={sort()} onChange={setSort} />;
    }
    const view = render(() => <Preview />);
    const group = view.getByRole("group", { name: "Sort topics" });
    expect(group).toBeInTheDocument();
    const current = view.getByRole("button", { name: "Default" });
    const incomplete = view.getByRole("button", { name: "Incomplete" });
    expect(current).toHaveAttribute("aria-pressed", "true");
    expect(incomplete).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(incomplete);
    flush();
    expect(current).toHaveAttribute("aria-pressed", "false");
    expect(incomplete).toHaveAttribute("aria-pressed", "true");
  });
});
