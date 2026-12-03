import { cleanup, render } from "@solidjs/testing-library";
import { afterEach, describe, expect, test } from "vitest";
import type { TopicProgress } from "../../lib/api/modules/progress.api";
import { parseBrowseSearch } from "../../lib/problems/browse-query";
import { DashboardPracticeInsights } from "./DashboardPracticeInsights";

afterEach(cleanup);
const uuid = (n: number) => `${String(n).padStart(8,"0")}-0000-4000-8000-000000000000`;
const topic = (n: number, name: string, unsolved: number, solved = 0): TopicProgress => ({
  id: uuid(n), name, unsolved, solved, total: solved + unsolved,
  percentComplete: solved + unsolved ? Math.round(100 * solved / (solved + unsolved)) : 0,
});

describe("DashboardPracticeInsights", () => {
  test("displays ranked topics and provides actionable filtered browse links", () => {
    const view = render(() => <DashboardPracticeInsights topics={[topic(1,"Arrays",1,4), topic(2,"Graphs",5,0), topic(3,"Done",0,3)]} />);
    const links = view.getAllByRole("link", { name: /Practice remaining/ });
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAccessibleName("Practice remaining Graphs problems");
    const query = links[0].getAttribute("href")?.split("?")[1] ?? "";
    expect(parseBrowseSearch(query).status).toBe("unsolved");
    expect(parseBrowseSearch(query).topicId).toBe(uuid(2));
    expect(view.getByRole("progressbar", { name: /Graphs: 0% of saved problems solved/ })).toBeInTheDocument();
    expect(view.queryByText("Done")).not.toBeInTheDocument();
  });
  test("does not present an all-solved topic library as weakness", () => {
    const view = render(() => <DashboardPracticeInsights topics={[topic(1,"Arrays",0,4)]} />);
    expect(view.getByText("No unfinished problems in your tagged topics.")).toBeInTheDocument();
    expect(view.queryByRole("link", { name: /Practice remaining/ })).not.toBeInTheDocument();
  });
  test("shows an empty-state route to manage topics", () => {
    const view = render(() => <DashboardPracticeInsights topics={[]} />);
    expect(view.getByText(/No topics yet/)).toBeInTheDocument();
    expect(view.getAllByRole("link", { name: /topics/i }).length).toBeGreaterThan(0);
  });
});
