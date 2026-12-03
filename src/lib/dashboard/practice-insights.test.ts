import { describe, expect, test } from "vitest";
import type { TopicProgress, PlatformProgress } from "../api/modules/progress.api";
import { parseBrowseSearch } from "../problems/browse-query";
import { activePlatformProgress, topUnfinishedTopics, unfinishedTopicHref } from "./practice-insights";

const uuid = (n: number) => `${String(n).padStart(8, "0")}-0000-4000-8000-000000000000`;
const topic = (n: number, name: string, unsolved: number, solved = 0): TopicProgress => ({
  id: uuid(n), name, unsolved, solved, total: unsolved + solved,
  percentComplete: unsolved + solved ? Math.round(100 * solved / (unsolved + solved)) : 0,
});

describe("practice insights", () => {
  test("ranks only remaining work, with deterministic ties and a five-topic cap", () => {
    const rows = [topic(1,"Done",0,10),topic(2,"Graphs",5),topic(3,"Arrays",5),topic(4,"Empty",0),topic(5,"Trees",2),topic(6,"DP",1),topic(7,"Math",3),topic(8,"Strings",4)];
    const result = topUnfinishedTopics(rows);
    expect(result.map((row) => row.name)).toEqual(["Arrays","Graphs","Strings","Math","Trees"]);
    expect(rows[0].name).toBe("Done");
  });
  test("preserves independent topic counts without summing overlapping assignments", () => {
    const rows = [topic(1,"Arrays",3),topic(2,"Graphs",3)];
    expect(topUnfinishedTopics(rows).map((row) => row.unsolved)).toEqual([3,3]);
    expect(topUnfinishedTopics([], 5)).toEqual([]);
    expect(topUnfinishedTopics(rows, 0)).toEqual([]);
  });
  test("links directly into the canonical topic plus unsolved browse filter", () => {
    const query = unfinishedTopicHref(uuid(1)).split("?")[1] ?? "";
    expect(parseBrowseSearch(query).topicId).toBe(uuid(1));
    expect(parseBrowseSearch(query).status).toBe("unsolved");
  });
  test("sorts active platforms by saved library size without changing source data", () => {
    const rows: PlatformProgress[] = [
      {slug:"leetcode", name:"LeetCode", total:3, solved:1, unsolved:2},
      {slug:"other", name:"Other", total:0, solved:0, unsolved:0},
      {slug:"codeforces", name:"Codeforces", total:8, solved:6, unsolved:2},
    ];
    expect(activePlatformProgress(rows).map((x) => x.name)).toEqual(["Codeforces","LeetCode"]);
    expect(rows[0].name).toBe("LeetCode");
  });
});
