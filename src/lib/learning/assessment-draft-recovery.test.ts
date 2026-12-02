import { afterEach, describe, expect, test, vi } from "vitest";
import {
  assessmentRecoveryKey, readAssessmentRecovery,
  removeAssessmentRecovery, saveAssessmentRecovery,
} from "./assessment-draft-recovery";

const key = assessmentRecoveryKey(
  "user-a", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
);
const questions = [{
  kind: "true_false" as const,
  prompt: { stem: "What is ownership?" },
  gradingConfig: { correctValue: true },
  points: 1,
}];

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("assessment draft recovery storage", () => {
  test("scopes drafts to a specific user, guide and assessment", () => {
    expect(saveAssessmentRecovery(key, "a".repeat(64), questions)).toBe(true);
    expect(readAssessmentRecovery(key)?.questions).toEqual(questions);
    expect(readAssessmentRecovery(assessmentRecoveryKey(
      "user-b", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    ))).toBeUndefined();
    removeAssessmentRecovery(key);
    expect(readAssessmentRecovery(key)).toBeUndefined();
  });

  test("removes stale and malformed copies instead of restoring them", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T00:00:00.000Z"));
    saveAssessmentRecovery(key, "a".repeat(64), questions);
    vi.setSystemTime(new Date("2026-12-04T00:00:00.000Z"));
    expect(readAssessmentRecovery(key)).toBeUndefined();
    expect(sessionStorage.getItem(key)).toBeNull();
    sessionStorage.setItem(key, '{"fingerprint":"invalid","questions":[],"savedAt":0}');
    expect(readAssessmentRecovery(key)).toBeUndefined();
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  test("refuses oversized snapshots without overwriting a valid recovery", () => {
    saveAssessmentRecovery(key, "a".repeat(64), questions);
    const huge = [{
      ...questions[0],
      prompt: { stem: "a".repeat(600_000) },
    }];
    expect(saveAssessmentRecovery(key, "b".repeat(64), huge)).toBe(false);
    expect(readAssessmentRecovery(key)?.fingerprint).toBe("a".repeat(64));
  });
});
