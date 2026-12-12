import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import { publicGuidePath } from "../../../lib/learning/paths";

const publicGuide = vi.hoisted(() => vi.fn());
vi.mock("../../../lib/api/modules/public-learning.api", () => ({ publicLearningApi: { guide: publicGuide } }));

import { GuideVisibilityPanel } from "./GuideVisibilityPanel";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

beforeAll(() => {
  // jsdom has no modal dialog support.
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true; };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false; };
});
beforeEach(() => {
  publicGuide.mockReset().mockResolvedValue({ lessonCount: 3 });
});
afterEach(cleanup);

const noop = async () => {};

async function settle() {
  await flush();
  await Promise.resolve();
  await flush();
}

describe("GuideVisibilityPanel", () => {
  test("a private guide publishes after confirmation", async () => {
    const onSetPublished = vi.fn(async () => {});
    const view = render(() => (
      <GuideVisibilityPanel guideId={guideId} publishedAt={null} archived={false} draftCount={0} onSetPublished={onSetPublished} />
    ));
    expect(view.getByText("Private")).toBeInTheDocument();
    expect(view.getByText("Only you can see this guide.")).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: "Publish" }));
    await settle();
    expect(onSetPublished).not.toHaveBeenCalled();

    const dialog = view.getByRole("dialog", { name: "Publish this guide?", hidden: true });
    const confirm = Array.from(dialog.querySelectorAll("button")).find((button) => button.textContent === "Publish")!;
    fireEvent.click(confirm);
    await settle();
    expect(onSetPublished).toHaveBeenCalledWith(true);
    expect(view.getByRole("status")).toHaveTextContent("Your guide is public.");
  });

  test("a public guide links to its reader page and counts hidden drafts", () => {
    const view = render(() => (
      <GuideVisibilityPanel guideId={guideId} publishedAt="2026-12-11T10:00:00.000Z" archived={false} draftCount={2}
        onSetPublished={noop} />
    ));
    expect(view.getByText("Public")).toBeInTheDocument();
    expect(view.getByRole("link", { name: "View public guide" })).toHaveAttribute("href", publicGuidePath(guideId));
    expect(view.getByText("2 draft steps are hidden from readers.")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "Unpublish" })).toBeInTheDocument();
  });

  test("an archived guide cannot be published", () => {
    const view = render(() => (
      <GuideVisibilityPanel guideId={guideId} publishedAt={null} archived draftCount={0} onSetPublished={noop} />
    ));
    expect(view.queryByRole("button", { name: "Publish" })).toBeNull();
    expect(view.getByText(/Restore this guide to publish it/)).toBeInTheDocument();
  });

  test("shows the server's reason when publishing fails", async () => {
    const onSetPublished = vi.fn(async () => {
      throw new Error("Add content to at least one step before publishing.");
    });
    const view = render(() => (
      <GuideVisibilityPanel guideId={guideId} publishedAt={null} archived={false} draftCount={0} onSetPublished={onSetPublished} />
    ));
    fireEvent.click(view.getByRole("button", { name: "Publish" }));
    await settle();
    const dialog = view.getByRole("dialog", { name: "Publish this guide?", hidden: true });
    fireEvent.click(Array.from(dialog.querySelectorAll("button")).find((button) => button.textContent === "Publish")!);
    await settle();
    expect(view.getByText("Add content to at least one step before publishing.")).toBeInTheDocument();
  });

  test("a public guide says how many lessons readers see", async () => {
    publicGuide.mockResolvedValue({ lessonCount: 7 });
    const view = render(() => (
      <GuideVisibilityPanel guideId={guideId} publishedAt="2026-01-01T00:00:00.000Z" archived={false} draftCount={2} onSetPublished={noop} />
    ));
    await settle();
    expect(publicGuide).toHaveBeenCalledWith(guideId, expect.any(AbortSignal));
    expect(view.getByText(/Readers see 7 lessons/)).toBeInTheDocument();
    expect(view.getByText("2 draft steps are hidden from readers.")).toBeInTheDocument();
  });

  test("a private guide does not ask for the public count", async () => {
    render(() => (
      <GuideVisibilityPanel guideId={guideId} publishedAt={null} archived={false} draftCount={0} onSetPublished={noop} />
    ));
    await settle();
    expect(publicGuide).not.toHaveBeenCalled();
  });
});
