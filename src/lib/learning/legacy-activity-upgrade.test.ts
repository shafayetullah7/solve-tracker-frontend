import { describe, expect, it } from "vitest";
import { enableLegacyActivityResponse } from "./legacy-activity-upgrade";
import type { ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type Block = ReplaceNodeContentInput["blocks"][number];
const generated = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

describe("enableLegacyActivityResponse", () => {
  const legacy: Block = {
    type: "activity",
    payload: {
      title: "Build a driver",
      instructions: "1. Read a register.\n2. Compare output.",
      expectedOutcome: "A valid register value.",
      estimatedMinutes: 25,
    },
  };
  it("only attaches a new identity and leaves the authored content intact", () => {
    const original: Block[] = [{ type: "text", payload: { body: "Intro" } }, legacy];
    const upgraded = enableLegacyActivityResponse(original, 1, () => generated);
    expect(upgraded[1]).toEqual({
      ...legacy,
      payload: { ...legacy.payload, activityId: generated },
    });
    expect(upgraded[0]).toEqual(original[0]);
    expect(original[1]).toEqual(legacy);
    expect((original[1] as typeof legacy).payload.activityId).toBeUndefined();
  });

  it("does not change a modern activity's stable response identity", () => {
    const first = enableLegacyActivityResponse([legacy], 0, () => generated);
    const second = enableLegacyActivityResponse(first, 0, () => "cccccccc-cccc-4ccc-8ccc-cccccccccccc");
    expect(second).toEqual(first);
  });

  it("refuses an identity collision and ignores non-activity blocks", () => {
    const modern: Block = { ...legacy, payload: { ...legacy.payload, activityId: generated } };
    expect(() => enableLegacyActivityResponse([modern, legacy], 1, () => generated))
      .toThrow("not unique");
    const reading: Block = { type: "text", payload: { body: "Notes" } };
    expect(enableLegacyActivityResponse([reading], 0, () => generated)).toEqual([reading]);
  });
});
