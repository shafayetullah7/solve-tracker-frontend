import { afterEach, describe, expect, test, vi } from "vitest";
import {
  contentRecoveryKey, discardContentRecovery, readContentRecovery, saveContentRecovery,
} from "./content-draft-recovery";

const key = contentRecoveryKey("owner-a", "guide-a", "step-a");
const blocks = [{ type: "text" as const, payload: { body: "Unsent notes" } }];

afterEach(() => {
  sessionStorage.clear();
  vi.useRealTimers();
});

describe("lesson draft recovery storage", () => {
  test("isolates recovery by account, guide and step", () => {
    expect(saveContentRecovery(key, "7", blocks)).toBe(true);
    expect(readContentRecovery(key)?.blocks).toEqual(blocks);
    expect(readContentRecovery(contentRecoveryKey("owner-b", "guide-a", "step-a"))).toBeUndefined();
    expect(readContentRecovery(contentRecoveryKey("owner-a", "guide-b", "step-a"))).toBeUndefined();
    discardContentRecovery(key);
    expect(readContentRecovery(key)).toBeUndefined();
  });

  test("rejects stale, corrupted and oversized recovery copies", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-02T00:00:00.000Z"));
    saveContentRecovery(key, "8", blocks);
    vi.setSystemTime(new Date("2026-12-04T00:00:00.000Z"));
    expect(readContentRecovery(key)).toBeUndefined();
    expect(sessionStorage.getItem(key)).toBeNull();
    sessionStorage.setItem(key, '{"revision":"invalid","blocks":[],"savedAt":1}');
    expect(readContentRecovery(key)).toBeUndefined();
    expect(sessionStorage.getItem(key)).toBeNull();
    expect(saveContentRecovery(key, "8", [{ type: "text", payload: { body: "x".repeat(1_100_000) } }])).toBe(false);
  });
});
