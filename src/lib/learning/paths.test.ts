import { describe, expect, test } from "vitest";
import {
  isPublicLearningPath,
  learningEditPath,
  learningStudyPath,
  publicGuidePath,
  publicLearningPath,
  publicLessonPath,
} from "./paths";

const guideId = "550e8400-e29b-41d4-a716-446655440000";
const nodeId = "6ba7b810-9dad-11d1-80b4-00c04fd430c8";

describe("learning paths", () => {
  test("study and edit deep links", () => {
    expect(learningStudyPath(guideId, nodeId)).toBe(
      `/app/learning/${guideId}/study/${nodeId}`,
    );
    expect(learningEditPath(guideId, nodeId)).toBe(
      `/app/learning/${guideId}/edit/${nodeId}`,
    );
  });

  test("rejects invalid node ids", () => {
    expect(() => learningStudyPath(guideId, "not-uuid")).toThrow();
  });

  test("public guide links use the live guide and step ids", () => {
    expect(publicGuidePath(guideId)).toBe(`/learning/${guideId}`);
    expect(publicLessonPath(guideId, nodeId)).toBe(`/learning/${guideId}/${nodeId}`);
    expect(() => publicLessonPath(guideId, "nope")).toThrow();
  });

  test("public catalog keeps only meaningful filters", () => {
    expect(publicLearningPath()).toBe("/learning");
    expect(publicLearningPath({ q: "  graphs ", author: "" })).toBe("/learning?q=graphs");
    expect(publicLearningPath({ author: "ana" })).toBe("/learning?author=ana");
  });

  test("recognizes public learning pages only", () => {
    expect(isPublicLearningPath("/learning")).toBe(true);
    expect(isPublicLearningPath(`/learning/${guideId}`)).toBe(true);
    expect(isPublicLearningPath("/learning-outlines")).toBe(false);
    expect(isPublicLearningPath("/app/learning")).toBe(false);
  });
});
