import { describe, expect, test } from "vitest";
import { ApiError } from "../api/errors";
import { describeManualBlocks, readStepJson, stepImportProblems } from "./step-json";

const text = { type: "text", payload: { body: "Hi" } };

describe("readStepJson", () => {
  test("reads a step export and counts the blocks it will import", () => {
    const reading = readStepJson(JSON.stringify({
      schemaVersion: 1, title: "Step",
      blocks: [text, { type: "assessment", payload: {} }, { type: "image", payload: {} }, text],
    }));
    expect(reading).toMatchObject({ ok: true, blockCount: 2, skipped: { assessment: 1, image: 1 } });
  });

  test("accepts a bare block list and a node copied from a guide export", () => {
    expect(readStepJson(JSON.stringify([text]))).toMatchObject({ ok: true, blockCount: 1 });
    expect(readStepJson(JSON.stringify({ localKey: "a", title: "A", blocks: [text] }))).toMatchObject({ ok: true, blockCount: 1 });
  });

  test("explains what is wrong instead of guessing", () => {
    expect(readStepJson("")).toMatchObject({ ok: false, message: "Choose a file or paste step JSON." });
    expect(readStepJson("{ nope")).toMatchObject({ ok: false, message: expect.stringContaining("isn’t valid JSON") });
    expect(readStepJson(JSON.stringify({ nodes: [] }))).toMatchObject({ ok: false, message: expect.stringContaining("whole-guide export") });
    expect(readStepJson(JSON.stringify({ title: "x" }))).toMatchObject({ ok: false, message: expect.stringContaining("\"blocks\" list") });
  });
});

describe("describeManualBlocks", () => {
  test("names only the kinds that are present", () => {
    expect(describeManualBlocks({ assessment: 0, image: 0 })).toBe("");
    expect(describeManualBlocks({ assessment: 1, image: 0 })).toBe("1 quiz block");
    expect(describeManualBlocks({ assessment: 2, image: 1 })).toBe("2 quiz blocks and 1 image block");
  });
});

describe("stepImportProblems", () => {
  test("lists the server's located problems", () => {
    const problems = stepImportProblems(new ApiError("http", "This JSON is not valid step content.", 400, "VALIDATION_ERROR", [
      { path: ["blocks", "2", "payload", "body"], message: "Expected string" },
    ]));
    expect(problems).toEqual({
      message: "This JSON is not valid step content.",
      details: ["blocks.2.payload.body: Expected string"],
    });
  });

  test("caps long lists and explains revision conflicts", () => {
    const many = Array.from({ length: 9 }, (_, index) => ({ path: [String(index)], message: "Bad" }));
    expect(stepImportProblems(new ApiError("http", "Invalid", 400, "VALIDATION_ERROR", many)).details).toHaveLength(7);
    expect(stepImportProblems(new ApiError("http", "Node content changed.", 409, "LEARNING_REVISION_CONFLICT")).message)
      .toContain("changed while you were importing");
  });
});
