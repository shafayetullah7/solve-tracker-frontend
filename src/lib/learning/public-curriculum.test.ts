import { describe, expect, test } from "vitest";
import type { PublicCurriculumNode } from "../api/modules/public-learning.api";
import { ancestorIds, childrenByParent, firstLessonWithin, lessonNeighbors, readableLessons } from "./public-curriculum";

const node = (id: string, parentId: string | null, hasContent = true): PublicCurriculumNode =>
  ({ id, parentId, title: id, hasContent });
const curriculum = [
  node("intro", null), node("part", null, false), node("a", "part"), node("b", "part"), node("c", null),
];

describe("public curriculum", () => {
  test("lists readable lessons in reading order", () => {
    expect(readableLessons(curriculum).map((entry) => entry.id)).toEqual(["intro", "a", "b", "c"]);
  });

  test("finds previous and next readable lessons across sections", () => {
    expect(lessonNeighbors(curriculum, "intro")).toMatchObject({ index: 0, total: 4, previous: undefined, next: { id: "a" } });
    expect(lessonNeighbors(curriculum, "b")).toMatchObject({ index: 2, previous: { id: "a" }, next: { id: "c" } });
    expect(lessonNeighbors(curriculum, "c").next).toBeUndefined();
    expect(lessonNeighbors(curriculum, "part")).toMatchObject({ index: -1, previous: undefined, next: undefined });
  });

  test("walks ancestors nearest first", () => {
    const nested = [node("root", null, false), node("mid", "root", false), node("leaf", "mid")];
    expect(ancestorIds(nested, "leaf")).toEqual(["mid", "root"]);
    expect(ancestorIds(nested, "root")).toEqual([]);
  });

  test("groups children by parent in order", () => {
    expect(childrenByParent(curriculum).get("part")?.map((entry) => entry.id)).toEqual(["a", "b"]);
  });

  test("finds the first lesson inside a section", () => {
    expect(firstLessonWithin(curriculum, "part")?.id).toBe("a");
    expect(firstLessonWithin(curriculum, "c")?.id).toBe("c");
    expect(firstLessonWithin([node("empty", null, false)], "empty")).toBeUndefined();
  });
});
