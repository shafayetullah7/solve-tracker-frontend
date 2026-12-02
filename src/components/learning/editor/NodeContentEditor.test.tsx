import { cleanup, fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, describe, expect, test, vi } from "vitest";
import { NodeContentEditor } from "./NodeContentEditor";
import type { ContentBlock } from "../../../lib/api/modules/learning-guides.api";

vi.mock("@solidjs/router", () => ({ useBeforeLeave: vi.fn() }));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const nodeId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function setup(onSave = vi.fn().mockResolvedValue(true)) {
  render(() => <NodeContentEditor guideId={guideId} nodeId={nodeId} nodeTitle="Interrupts" initialBlocks={[]} contentRevision="1" savePending={false} saveState="idle" onSave={onSave} />);
  return onSave;
}

describe("NodeContentEditor", () => {
  test("offers saved browser edits after remount without overwriting server content", async () => {
    const props = {
      guideId, nodeId, ownerId: "owner-a", nodeTitle: "Interrupts",
      initialBlocks: [] as ContentBlock[], contentRevision: "1",
      savePending: false, saveState: "idle" as const,
      onSave: vi.fn().mockResolvedValue(false),
    };
    const first = render(() => <NodeContentEditor {...props} />);
    fireEvent.click(screen.getByRole("button", { name: "+ text" }));
    await flush();
    fireEvent.input(screen.getByLabelText("Reading text"), {
      target: { value: "Recover this unsaved explanation" },
    });
    await waitFor(() => expect(sessionStorage.getItem(
      "practice.content.draft.v1:owner-a:" + guideId + ":" + nodeId,
    )).toContain("Recover this unsaved explanation"));
    first.unmount();

    render(() => <NodeContentEditor {...props} />);
    expect(screen.getByText("Unsaved lesson edits found in this browser tab")).toBeInTheDocument();
    expect(screen.queryByLabelText("Reading text")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Restore lesson edits" }));
    await flush();
    await waitFor(() => expect(screen.getByLabelText("Reading text"))
      .toHaveValue("Recover this unsaved explanation"));
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
  });

  test("refuses browser recovery if server content revision changed", () => {
    const key = "practice.content.draft.v1:owner-a:" + guideId + ":" + nodeId;
    sessionStorage.setItem(key, JSON.stringify({
      revision: "1", savedAt: Date.now(),
      blocks: [{ type: "text", payload: { body: "Stale browser draft" } }],
    }));
    render(() => <NodeContentEditor guideId={guideId} nodeId={nodeId}
      ownerId="owner-a" nodeTitle="Interrupts" initialBlocks={[]}
      contentRevision="2" savePending={false} saveState="idle"
      onSave={vi.fn().mockResolvedValue(true)} />);
    expect(screen.getByRole("button", { name: "Restore lesson edits" })).toBeDisabled();
    expect(sessionStorage.getItem(key)).toContain("Stale browser draft");
    fireEvent.click(screen.getByRole("button", { name: "Discard browser copy" }));
    expect(sessionStorage.getItem(key)).toBeNull();
  });

  test("keeps image insertion disabled unless explicitly gated on with a transport", () => {
    setup();
    expect(screen.queryByRole("button", { name: "+ image" })).not.toBeInTheDocument();
  });

  test("inserts a validated guide-owned image only after successful upload", async () => {
    const uploadImage = vi.fn(async (_file: File, _signal?: AbortSignal) => ({
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      url: "https://res.cloudinary.com/demo/image/upload/sensor.webp",
    }));
    const save = vi.fn().mockResolvedValue(true);
    const RealURL = URL;
    vi.stubGlobal("URL", class extends RealURL {
      static createObjectURL = vi.fn(() => "blob:learning-preview");
      static revokeObjectURL = vi.fn();
    });
    try {
      render(() => <NodeContentEditor guideId={guideId} nodeId={nodeId}
        nodeTitle="Images" initialBlocks={[]} contentRevision="1"
        savePending={false} saveState="idle" onSave={save}
        imageUploadsEnabled uploadImage={uploadImage} />);
      fireEvent.click(screen.getByRole("button", { name: "+ image" }));
      await flush();
      const chosen = new File(["image-data"], "image.png", { type: "image/png" });
      fireEvent.change(screen.getByLabelText("Image file"), {
        target: { files: [chosen] },
      });
      fireEvent.input(screen.getByLabelText("New image alternative text"), {
        target: { value: "Diagram of a sensor" },
      });
      await flush();
      fireEvent.click(screen.getByRole("button", { name: "Upload and insert" }));
      await waitFor(() => expect(uploadImage).toHaveBeenCalled());
      expect(uploadImage.mock.calls[0]?.[1]).toBeInstanceOf(AbortSignal);
      await waitFor(() => expect(screen.getByLabelText("Image alternative text")).toBeInTheDocument());
      expect(screen.queryByRole("textbox", { name: "New image alternative text" })).not.toBeInTheDocument();
      expect(screen.getByRole("img", { name: "Diagram of a sensor" }))
        .toHaveAttribute("src", "https://res.cloudinary.com/demo/image/upload/sensor.webp");
      await flush();
      fireEvent.click(screen.getByRole("button", { name: "Save now" }));
      await waitFor(() => expect(save).toHaveBeenCalledWith([{
        type: "image",
        payload: {
          mediaId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
          altText: "Diagram of a sensor",
        },
      }], "1"));
    } finally {
      cleanup();
      vi.unstubAllGlobals();
    }
  });

  test("removes an image draft without retaining its media reference in the save", async () => {
    const save = vi.fn().mockResolvedValue(true);
    const image: ContentBlock = {
      id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
      position: 0,
      schemaVersion: 1,
      type: "image",
      payload: {
        mediaId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        altText: "Sensor wiring diagram",
      },
    } as ContentBlock;
    render(() => <NodeContentEditor guideId={guideId} nodeId={nodeId}
      nodeTitle="Images" initialBlocks={[image]} contentRevision="1"
      savePending={false} saveState="idle" onSave={save} />);
    expect(screen.getByRole("img", { name: "Sensor wiring diagram" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    await flush();
    expect(screen.queryByRole("img", { name: "Sensor wiring diagram" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([], "1"));
  });

  test("includes resource edits in the saved snapshot", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ link" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Resource URL" }), { target: { value: "https://example.org/" } });
    fireEvent.input(screen.getByRole("textbox", { name: "Resource label" }), { target: { value: "Reference" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([{ type: "link", payload: { url: "https://example.org/", label: "Reference" } }], "1"));
    await waitFor(() => expect(screen.getByText("All changes saved")).toBeInTheDocument());
  });

  test("explicitly upgrades a legacy activity without changing its instructions", async () => {
    const onSave = vi.fn().mockResolvedValue(true);
    const activity = {
      id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      position: 0,
      schemaVersion: 1,
      type: "activity",
      payload: {
        title: "Build a driver",
        instructions: "Read a register and verify the value.",
        expectedOutcome: "The value matches.",
      },
    } as ContentBlock;
    render(() => <NodeContentEditor guideId={guideId} nodeId={nodeId}
      nodeTitle="Interrupts" initialBlocks={[activity]} contentRevision="1"
      savePending={false} saveState="idle" onSave={onSave} />);
    expect(screen.getByRole("button", { name: "Enable learner responses" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Enable learner responses" }));
    await flush();
    expect(screen.queryByRole("button", { name: "Enable learner responses" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const [draft, revision] = onSave.mock.calls.at(-1)!;
    expect(revision).toBe("1");
    expect(draft[0]).toMatchObject({ type: "activity", payload: {
      title: "Build a driver",
      instructions: "Read a register and verify the value.",
      expectedOutcome: "The value matches.",
    } });
    expect(draft[0].payload.activityId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(activity.payload).not.toHaveProperty("activityId");
  });

  test("duplicates reading blocks immediately after their source", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ text" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Reading text" }), {
      target: { value: "Ownership and borrowing" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    await flush();
    const inputs = screen.getAllByRole("textbox", { name: "Reading text" }) as HTMLTextAreaElement[];
    expect(inputs).toHaveLength(2);
    expect(inputs.map((input) => input.value)).toEqual([
      "Ownership and borrowing", "Ownership and borrowing",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([
      { type: "text", payload: { body: "Ownership and borrowing" } },
      { type: "text", payload: { body: "Ownership and borrowing" } },
    ], "1"));
  });

  test("duplicates activities without copying their stable response identity", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ activity" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Duplicate" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [draft] = save.mock.calls.at(-1)!;
    expect(draft).toHaveLength(2);
    expect(draft[0]?.type).toBe("activity");
    expect(draft[1]?.type).toBe("activity");
    expect(draft[0]?.payload.title).toBe(draft[1]?.payload.title);
    expect(draft[0]?.payload.activityId).toBeTruthy();
    expect(draft[1]?.payload.activityId).toBeTruthy();
    expect(draft[0]?.payload.activityId).not.toBe(draft[1]?.payload.activityId);
  });

  test("preserves a media image when editing its caption", async () => {
    const save = vi.fn().mockResolvedValue(true);
    const mediaId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const initialBlocks: ContentBlock[] = [
      {
        id: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
        position: 0,
        schemaVersion: 1,
        type: "image",
        payload: { mediaId, altText: "MCU pin layout", caption: "Original" },
      },
      {
        id: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
        position: 1,
        schemaVersion: 1,
        type: "text",
        payload: { body: "Read the pins." },
      },
    ];
    render(() => <NodeContentEditor guideId={guideId} nodeId={nodeId}
      nodeTitle="Pins" initialBlocks={initialBlocks} contentRevision="1"
      savePending={false} saveState="idle" onSave={save} />);
    expect(screen.getByRole("img", { name: "MCU pin layout" }))
      .toHaveAttribute("src", `/api/learning/guides/${guideId}/images/${mediaId}`);
    expect(screen.queryByRole("button", { name: "+ image" })).not.toBeInTheDocument();
    fireEvent.input(screen.getByRole("textbox", { name: "Image caption" }), {
      target: { value: "Updated caption" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [draft] = save.mock.calls.at(-1)!;
    expect(draft[0]).toEqual({
      type: "image",
      payload: { mediaId, altText: "MCU pin layout", caption: "Updated caption" },
    });
    expect(draft[1]).toEqual({ type: "text", payload: { body: "Read the pins." } });
  });

  test("does not save an image with empty alternative text", async () => {
    const save = vi.fn().mockResolvedValue(true);
    render(() => <NodeContentEditor guideId={guideId} nodeId={nodeId}
      nodeTitle="Pins" contentRevision="1" savePending={false} saveState="idle"
      initialBlocks={[{
        id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
        position: 0, schemaVersion: 1, type: "image",
        payload: { mediaId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd", altText: "Diagram" },
      }]} onSave={save} />);
    fireEvent.input(screen.getByRole("textbox", { name: "Image alternative text" }), {
      target: { value: " " },
    });
    await flush();
    expect(screen.getByText(/Image requires a valid media ID/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save now" })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
  });

  test("shows unsaved content in the draft preview", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "+ text" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Reading text" }), { target: { value: "Interrupt handlers run when an event occurs." } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Preview draft" }));
    await flush();
    expect(screen.getByText("Interrupt handlers run when an event occurs.")).toBeInTheDocument();
  });

  test("draft preview uses the same safe formatted reading view as study mode", async () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "+ text" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Reading text" }), {
      target: { value: "## Borrowing\nRust uses **ownership** to prevent unsafe access." },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Preview draft" }));
    await flush();
    expect(screen.getByRole("heading", { level: 3, name: "Borrowing" })).toBeInTheDocument();
    expect(screen.getByText("ownership", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText(/Draft preview · Includes unsaved edits/)).toBeInTheDocument();
  });

  test("formatting toolbar wraps selected reading text and saves the authored Markdown source", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ text" }));
    await flush();
    const textarea = screen.getByRole("textbox", { name: "Reading text" }) as HTMLTextAreaElement;
    fireEvent.input(textarea, { target: { value: "Rust borrowing works" } });
    await flush();
    textarea.focus();
    textarea.setSelectionRange(5, 14);
    fireEvent.click(screen.getByRole("button", { name: "Bold" }));
    await flush();
    expect(textarea).toHaveValue("Rust **borrowing** works");
    fireEvent.click(screen.getByRole("button", { name: "Preview draft" }));
    await flush();
    expect(screen.getByText("borrowing", { selector: "strong" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to editing" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([
      { type: "text", payload: { body: "Rust **borrowing** works" } },
    ], "1"));
  });

  test("creates, previews and saves a native warning callout", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ callout" }));
    await flush();
    fireEvent.change(screen.getByRole("combobox", { name: "Callout type" }), { target: { value: "warning" } });
    fireEvent.input(screen.getByRole("textbox", { name: "Callout heading" }), {
      target: { value: "Borrowing caution" },
    });
    fireEvent.input(screen.getByRole("textbox", { name: "Callout body" }), {
      target: { value: "Avoid **dangling references** in Option<T>." },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Preview draft" }));
    await flush();
    expect(screen.getByRole("region", { name: "Warning Borrowing caution" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Borrowing caution" })).toBeInTheDocument();
    expect(screen.getByText("dangling references", { selector: "strong" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to editing" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([
      { type: "callout", payload: {
        tone: "warning", title: "Borrowing caution",
        body: "Avoid **dangling references** in Option<T>.",
      } },
    ], "1"));
  });

  test("authors, previews, and saves a mathematical equation", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ math" }));
    await flush();
    fireEvent.change(screen.getByRole("combobox", { name: "Equation layout" }), {
      target: { value: "inline" },
    });
    fireEvent.input(screen.getByRole("textbox", { name: "Equation source" }), {
      target: { value: "a^2+b^2=c^2" },
    });
    fireEvent.input(screen.getByRole("textbox", { name: "Equation caption" }), {
      target: { value: "Pythagorean equation" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Preview draft" }));
    await flush();
    expect(screen.getByRole("math", { name: "Pythagorean equation" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Back to editing" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([
      { type: "math", payload: { mode: "inline", source: "a^2+b^2=c^2", caption: "Pythagorean equation" } },
    ], "1"));
  });

  test("prevents saving an empty math source while retaining the draft", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ math" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Equation source" }), {
      target: { value: " " },
    });
    await flush();
    expect(screen.getByText(/Equation source cannot be empty/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save now" })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
  });

  test("creates, edits, previews, and saves a structured diagram", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ diagram" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Diagram title" }), {
      target: { value: "Hardware flow" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Add node" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Node label 2" }), {
      target: { value: "Check input" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Add connection" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Preview draft" }));
    await flush();
    expect(screen.getByText("Hardware flow")).toBeInTheDocument();
    expect(screen.getByText("Diagram text alternative")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to editing" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([
      { type: "diagram", payload: {
        title: "Hardware flow",
        nodes: [
          { id: "start", label: "Start", shape: "terminal", x: 500, y: 120 },
          { id: "node1", label: "Check input", shape: "box", x: 380, y: 150 },
        ],
        edges: [{ from: "start", to: "node1" }],
      } },
    ], "1"));
  });

  test("auto-arranges diagram nodes without changing their identities or connections", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ diagram" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Add node" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Add connection" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Auto arrange" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const draft = save.mock.calls.at(-1)?.[0] as Array<{ type: string; payload: {
      nodes: Array<{ id: string; x: number; y: number }>;
      edges: Array<{ from: string; to: string }>;
    } }>;
    expect(draft[0]?.type).toBe("diagram");
    expect(draft[0]?.payload.nodes.map((n) => n.id)).toEqual(["start", "node1"]);
    expect(draft[0]?.payload.edges).toEqual([{ from: "start", to: "node1" }]);
    expect(draft[0]?.payload.nodes[0]?.y).toBeLessThan(draft[0]!.payload.nodes[1]!.y);
  });

  test("authors, previews and saves a hands-on learning activity", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ activity" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Activity title" }), {
      target: { value: "Build a sensor driver" },
    });
    fireEvent.input(screen.getByRole("textbox", { name: "Activity instructions" }), {
      target: { value: "Implement **safe** register reads." },
    });
    fireEvent.input(screen.getByRole("textbox", { name: "Expected outcome" }), {
      target: { value: "The driver reads a value." },
    });
    fireEvent.input(screen.getByRole("spinbutton", { name: "Estimated minutes" }), {
      target: { value: "30" },
    });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Preview draft" }));
    await flush();
    expect(screen.getByText("safe", { selector: "strong" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Back to editing" }));
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalled());
    const [draft, revision] = save.mock.calls.at(-1)!;
    expect(revision).toBe("1");
    expect(draft).toHaveLength(1);
    expect(draft[0]).toMatchObject({ type: "activity", payload: {
      title: "Build a sensor driver",
      instructions: "Implement **safe** register reads.",
      expectedOutcome: "The driver reads a value.",
      estimatedMinutes: 30,
    } });
    expect(draft[0].payload.activityId).toMatch(/^[0-9a-f-]{36}$/i);
  });

  test("blocks saving an activity without instructions", async () => {
    const save = setup();
    fireEvent.click(screen.getByRole("button", { name: "+ activity" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Activity instructions" }), {
      target: { value: " " },
    });
    await flush();
    expect(screen.getByRole("button", { name: "Save now" })).toBeDisabled();
    expect(save).not.toHaveBeenCalled();
  });

  test("retains a failed save for explicit retry", async () => {
    const save = setup(vi.fn().mockResolvedValue(false));
    fireEvent.click(screen.getByRole("button", { name: "+ text" }));
    await flush();
    fireEvent.input(screen.getByRole("textbox", { name: "Reading text" }), { target: { value: "Keep this draft" } });
    await flush();
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save now" })).toBeEnabled());
    expect(screen.getByRole("textbox", { name: "Reading text" })).toHaveValue("Keep this draft");
    fireEvent.click(screen.getByRole("button", { name: "Save now" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  });
  test("locks unsupported blocks instead of replacing them with empty text", async () => {
    const save = vi.fn().mockResolvedValue(true);
    const future = {
      id: "11111111-1111-4111-8111-111111111111",
      type: "image",
      position: 0,
      schemaVersion: 2,
      payload: { mediaId: "future-media", alt: "Hardware diagram" },
    } as unknown as ContentBlock;
    render(() => <NodeContentEditor
      guideId={guideId}
      nodeId={nodeId}
      nodeTitle="Hardware diagrams"
      initialBlocks={[future]}
      contentRevision="3"
      savePending={false}
      saveState="idle"
      onSave={save}
    />);
    await flush();
    expect(screen.getByText(/unrecognized or malformed content blocks/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Preview draft" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Copy original blocks" })).toBeEnabled();
    expect(save).not.toHaveBeenCalled();
  });

});
