import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageUploadPanel } from "./ImageUploadPanel";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const mediaId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const receipt = { id: mediaId, url: "https://res.cloudinary.com/demo/image/upload/diagram.webp" };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup(onUpload = vi.fn(async (_file: File, _signal?: AbortSignal) => receipt)) {
  const RealURL = URL;
  const revokeObjectURL = vi.fn();
  vi.stubGlobal("URL", class extends RealURL {
    static createObjectURL = vi.fn(() => "blob:image-preview");
    static revokeObjectURL = revokeObjectURL;
  });
  const onInserted = vi.fn(() => true);
  render(() => <ImageUploadPanel guideId={guideId} onUpload={onUpload}
    onInserted={onInserted} onCancel={vi.fn()} />);
  return { onUpload, onInserted, revokeObjectURL };
}

function selectValidImage() {
  const file = new File(["bytes"], "board.png", { type: "image/png" });
  fireEvent.change(screen.getByLabelText("Image file"), { target: { files: [file] } });
  fireEvent.input(screen.getByLabelText("New image alternative text"), {
    target: { value: "Circuit diagram" },
  });
  return file;
}

describe("shared Cloudinary ImageUploadPanel", () => {
  it("requires a supported image and descriptive alternative text", async () => {
    const { onUpload } = setup();
    expect(screen.getByRole("button", { name: "Upload and insert" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("Image file"), {
      target: { files: [new File(["svg"], "file.svg", { type: "image/svg+xml" })] },
    });
    fireEvent.input(screen.getByLabelText("New image alternative text"), {
      target: { value: "Circuit diagram" },
    });
    await flush();
    expect(screen.getByRole("button", { name: "Upload and insert" })).toBeDisabled();
    expect(onUpload).not.toHaveBeenCalled();
  });

  it("inserts a mediaId block after a successful shared-media upload", async () => {
    const { onUpload, onInserted, revokeObjectURL } = setup();
    const file = selectValidImage();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(onInserted).toHaveBeenCalledTimes(1));
    expect(onUpload).toHaveBeenCalledWith(file, expect.any(AbortSignal));
    expect(onInserted).toHaveBeenCalledWith({
      type: "image", payload: { mediaId, altText: "Circuit diagram" },
    }, receipt.url);
    cleanup();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:image-preview");
  });

  it("retries a rejected insertion without repeating the completed upload", async () => {
    const { onUpload, onInserted } = setup();
    onInserted.mockReturnValueOnce(false).mockReturnValueOnce(true);
    selectValidImage();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(onInserted).toHaveBeenCalledTimes(1));
    expect(screen.getByText(/lesson draft could not accept it/)).toBeInTheDocument();
    expect(screen.queryByText(/Image added to the draft/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Upload and insert" })).not.toBeInTheDocument();
    expect(onUpload).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Retry insertion" }));
    await flush();
    expect(onInserted).toHaveBeenCalledTimes(2);
    expect(onInserted.mock.calls[1]).toEqual(onInserted.mock.calls[0]);
    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Retry insertion" })).not.toBeInTheDocument();
    expect(screen.getByText(/Image added to the draft/)).toBeInTheDocument();
  });

  it("preserves the form and draft on upload failure", async () => {
    const upload = vi.fn(async (_file: File, _signal?: AbortSignal): Promise<typeof receipt> => {
      throw new Error("Upload unavailable");
    });
    const { onInserted } = setup(upload);
    selectValidImage();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(screen.getByText("Upload unavailable")).toBeInTheDocument());
    expect(onInserted).not.toHaveBeenCalled();
  });

  it("aborts pending requests and ignores late upload results", async () => {
    let complete!: (value: typeof receipt) => void;
    const upload = vi.fn((_file: File, _signal?: AbortSignal) =>
      new Promise<typeof receipt>(resolve => { complete = resolve; }));
    const { onUpload, onInserted } = setup(upload);
    selectValidImage();
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
    await waitFor(() => expect(onUpload).toHaveBeenCalledTimes(1));
    const signal = onUpload.mock.calls[0]?.[1];
    fireEvent.click(screen.getByRole("button", { name: "Cancel upload" }));
    expect(signal?.aborted).toBe(true);
    complete(receipt);
    await flush();
    expect(onInserted).not.toHaveBeenCalled();
  });
});
