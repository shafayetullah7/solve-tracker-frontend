import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageUploadPanel } from "./ImageUploadPanel";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const assetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup(onUpload = vi.fn(async () => ({
  assetId, guideId, mimeType: "image/webp" as const,
  byteSize: 120, width: 200, height: 100, altText: "Circuit diagram",
}))) {
  const RealURL = URL;
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", class extends RealURL {
    static createObjectURL = vi.fn(() => "blob:private-preview");
    static revokeObjectURL = revokeObjectURL;
  });
  const onInserted = vi.fn();
  const onCancel = vi.fn();
  render(() => <ImageUploadPanel guideId={guideId} onUpload={onUpload}
    onInserted={onInserted} onCancel={onCancel} />);
  return { onUpload, onInserted, onCancel, revokeObjectURL };
}

describe("ImageUploadPanel", () => {
  it("prevents uploading without a valid file or alt text", async () => {
    const { onUpload } = setup();
    expect(screen.getByRole("button", { name: "Upload and insert" })).toBeDisabled();
    const invalid = new File(["<svg/>"], "file.svg", { type: "image/svg+xml" });
    fireEvent.change(screen.getByLabelText("Image file"), { target: { files: [invalid] } });
    fireEvent.input(screen.getByLabelText("New image alternative text"), {
      target: { value: "Circuit diagram" },
    });
    await flush();
    expect(screen.getByRole("button", { name: "Upload and insert" })).toBeDisabled();
    expect(onUpload).not.toHaveBeenCalled();
    expect(screen.queryByAltText("Selected image preview")).not.toBeInTheDocument();
  });

  it("aborts an in-flight upload and ignores a late success", async () => {
    let complete!: (value: { assetId: string; guideId: string; mimeType: "image/webp"; byteSize: number; width: number; height: number; altText: string }) => void;
    const upload = vi.fn((_file: File, _alt: string, _signal: AbortSignal) =>
      new Promise<{
        assetId: string; guideId: string; mimeType: "image/webp";
        byteSize: number; width: number; height: number; altText: string;
      }>(resolve => { complete = resolve; }));
    const { onInserted, onUpload } = setup(upload);
    const file = new File(["bytes"], "file.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Image file"), { target: { files: [file] } });
    fireEvent.input(screen.getByLabelText("New image alternative text"), {
      target: { value: "Circuit diagram" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(1));
    const signal = onUpload.mock.calls[0]![2];
    fireEvent.click(screen.getByRole("button", { name: "Cancel upload" }));
    expect(signal.aborted).toBe(true);
    complete({ assetId, guideId, mimeType: "image/webp", byteSize: 120,
      width: 100, height: 100, altText: "Circuit diagram" });
    await flush();
    expect(onInserted).not.toHaveBeenCalled();
    expect(screen.getByText(/server may still be processing/)).toBeInTheDocument();
  });

  it("keeps the form open on upload failures and never inserts a block", async () => {
    const upload = vi.fn(async () => { throw new Error("Upload unavailable"); });
    const { onInserted } = setup(upload);
    const file = new File(["bytes"], "file.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Image file"), { target: { files: [file] } });
    fireEvent.input(screen.getByLabelText("New image alternative text"), {
      target: { value: "Circuit diagram" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(screen.getByText("Upload unavailable")).toBeInTheDocument());
    expect(onInserted).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Upload and insert" })).toBeEnabled();
  });

  it("uses the same request UUID when retrying an ambiguous upload error", async () => {
    const upload = vi.fn()
      .mockRejectedValueOnce(new Error("Connection interrupted"))
      .mockResolvedValueOnce({
        assetId, guideId, mimeType: "image/webp",
        byteSize: 120, width: 200, height: 100, altText: "Circuit diagram",
      });
    const { onInserted } = setup(upload);
    const file = new File(["bytes"], "file.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Image file"), { target: { files: [file] } });
    fireEvent.input(screen.getByLabelText("New image alternative text"), {
      target: { value: "Circuit diagram" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(screen.getByText("Connection interrupted")).toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(onInserted).toHaveBeenCalledTimes(1));
    const firstId = upload.mock.calls[0]?.[3];
    expect(firstId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(upload.mock.calls[1]?.[3]).toBe(firstId);
  });

  it("inserts exactly once and frees temporary preview URLs on unmount", async () => {
    const { onInserted, onUpload, revokeObjectURL } = setup();
    const file = new File(["bytes"], "file.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("Image file"), { target: { files: [file] } });
    fireEvent.input(screen.getByLabelText("New image alternative text"), {
      target: { value: "Circuit diagram" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(onInserted).toHaveBeenCalledTimes(1));
    expect(onInserted).toHaveBeenCalledWith({
      type: "image", payload: { assetId, altText: "Circuit diagram" },
    });
    expect(onUpload).toHaveBeenCalledTimes(1);
    cleanup();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:private-preview");
  });
});
