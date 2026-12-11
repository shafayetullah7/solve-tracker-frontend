import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import { ApiError } from "../../../lib/api/errors";
import type { ContentBlock } from "../../../lib/api/modules/learning-guides.api";
import { StepJsonTransfer } from "./StepJsonTransfer";

beforeAll(() => {
  // jsdom has no modal dialog support.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
afterEach(cleanup);

const savedBlocks = [
  { id: "b1", position: 0, type: "text", payload: { body: "Old" }, schemaVersion: 1 },
  { id: "b2", position: 1, type: "assessment", payload: { assessmentId: "q", label: "Quiz" }, schemaVersion: 1 },
] as unknown as ContentBlock[];

const document = {
  schemaVersion: 1, title: "Step",
  blocks: [{ type: "text", payload: { body: "New" } }, { type: "image", payload: { mediaId: "m", altText: "x" } }],
};

const noExport = async () => ({ schemaVersion: 1 as const, title: "Step", blocks: [] });

async function settle() {
  await flush();
  await Promise.resolve();
  await flush();
}

function paste(view: ReturnType<typeof render>, value: string) {
  fireEvent.input(view.getByRole("textbox", { name: "Or paste step JSON", hidden: true }), { target: { value } });
}

describe("StepJsonTransfer", () => {
  test("previews what an import replaces and sends the document", async () => {
    const onImport = vi.fn(async () => ({ resourceId: "r", replayed: false, importedBlocks: 1, skippedBlocks: { assessment: 0, image: 1 } }));
    const view = render(() => <StepJsonTransfer nodeTitle="Borrowing" savedBlocks={savedBlocks} dirty onExport={noExport} onImport={onImport} />);
    fireEvent.click(view.getByRole("button", { name: "Import step JSON…", hidden: true }));
    await settle();
    paste(view, JSON.stringify(document));
    await settle();
    expect(view.getByText("1 block replaces the 2 saved blocks in this step.")).toBeInTheDocument();
    expect(view.getByText("1 image block in the file will be skipped.")).toBeInTheDocument();
    expect(view.getByText(/This step’s 1 quiz block will be removed/)).toBeInTheDocument();
    expect(view.getByText("Unsaved edits in this step will be discarded.")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Replace content", hidden: true }));
    await settle();
    expect(onImport).toHaveBeenCalledWith(document, expect.any(String));
  });

  test("keeps the dialog open with the server's located problems", async () => {
    const onImport = vi.fn(async () => {
      throw new ApiError("http", "This JSON is not valid step content.", 400, "VALIDATION_ERROR", [
        { path: ["blocks", "0", "payload", "body"], message: "Expected string" },
      ]);
    });
    const view = render(() => <StepJsonTransfer nodeTitle="Borrowing" savedBlocks={[]} dirty={false} onExport={noExport} onImport={onImport} />);
    fireEvent.click(view.getByRole("button", { name: "Import step JSON…", hidden: true }));
    await settle();
    paste(view, JSON.stringify({ blocks: [{ type: "text", payload: { body: 1 } }] }));
    await settle();
    fireEvent.click(view.getByRole("button", { name: "Replace content", hidden: true }));
    await settle();
    expect(view.getByText("This JSON is not valid step content.")).toBeInTheDocument();
    expect(view.getByText("blocks.0.payload.body: Expected string")).toBeInTheDocument();

    // A retry of the same document reuses its operation ID.
    fireEvent.click(view.getByRole("button", { name: "Replace content", hidden: true }));
    await settle();
    const calls = onImport.mock.calls as unknown as [unknown, string][];
    expect(calls[1]?.[1]).toBe(calls[0]?.[1]);
  });

  test("blocks the import of text that is not step JSON", async () => {
    const view = render(() => <StepJsonTransfer nodeTitle="Borrowing" savedBlocks={[]} dirty={false} onExport={noExport} onImport={vi.fn()} />);
    fireEvent.click(view.getByRole("button", { name: "Import step JSON…", hidden: true }));
    await settle();
    paste(view, JSON.stringify({ schemaVersion: 1, title: "Guide", nodes: [] }));
    await settle();
    expect(view.getByText(/whole-guide export/)).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Replace content", hidden: true })).toBeDisabled();
  });
});
