import { createSignal, Show } from "solid-js";
import type { createLearningGuidesApi } from "../../../lib/api/modules/learning-guides.api";
import { IconArchive, IconMore, IconTrash } from "../../../icons";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";

type LearningGuidesApi = Pick<ReturnType<typeof createLearningGuidesApi>, "lifecycle" | "remove">;

export type GuideManageMenuProps = {
  api: LearningGuidesApi;
  guide: { id: string; title: string; metadataRevision: string; archivedAt: string | null };
  publishedAt: string | null;
  /** The guide was archived or unarchived; reload it. */
  onChanged: () => void;
  /** The guide is now in Trash; leave the page. */
  onDeleted: () => void;
  /** A failed action, e.g. a stale revision; the caller shows it. */
  onError: (message: string) => void;
};

type Pending = "archive" | "unarchive" | "delete";

/** Archive/unarchive and move-to-Trash for one guide, behind a "More" menu. */
export function GuideManageMenu(props: GuideManageMenuProps) {
  const [pending, setPending] = createSignal<Pending>();
  const [confirm, setConfirm] = createSignal<"archive" | "delete">();
  let menu: HTMLDetailsElement | undefined;

  async function run(action: Pending) {
    if (pending()) return;
    setPending(action);
    const input = { expectedMetadataRevision: props.guide.metadataRevision, operationId: crypto.randomUUID() };
    try {
      if (action === "delete") await props.api.remove(props.guide.id, input);
      else await props.api.lifecycle(props.guide.id, { action, ...input });
      setConfirm(undefined);
      if (menu) menu.open = false;
      if (action === "delete") props.onDeleted();
      else props.onChanged();
    } catch (cause: unknown) {
      setConfirm(undefined);
      props.onError(cause instanceof Error ? cause.message : "Could not update guide.");
    } finally {
      setPending(undefined);
    }
  }

  const archived = () => Boolean(props.guide.archivedAt);

  return (
    <>
      <details ref={menu} class="relative" onKeyDown={(event) => {
        if (event.key !== "Escape" || !event.currentTarget.open) return;
        event.preventDefault();
        event.currentTarget.open = false;
        event.currentTarget.querySelector("summary")?.focus();
      }}>
        <summary class="ui-button min-w-11 list-none cursor-pointer justify-center px-2 [&::-webkit-details-marker]:hidden" data-variant="secondary"
          aria-label="More guide actions" title="More guide actions">
          <IconMore class="h-5 w-5" />
        </summary>
        <div class="absolute right-0 z-20 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-panel border border-line bg-surface p-1 shadow-panel">
          <Show when={archived()} fallback={
            <Button type="button" variant="ghost" class="w-full justify-start" disabled={Boolean(pending())} onClick={() => {
              if (props.publishedAt) setConfirm("archive");
              else void run("archive");
            }}>
              <IconArchive class="h-4 w-4 shrink-0" />{pending() === "archive" ? "Archiving…" : "Archive guide"}
            </Button>
          }>
            <Button type="button" variant="ghost" class="w-full justify-start" disabled={Boolean(pending())} onClick={() => void run("unarchive")}>
              <IconArchive class="h-4 w-4 shrink-0" />{pending() === "unarchive" ? "Unarchiving…" : "Unarchive guide"}
            </Button>
          </Show>
          <Button type="button" variant="ghost" class="w-full justify-start text-danger" disabled={Boolean(pending())} onClick={() => setConfirm("delete")}>
            <IconTrash class="h-4 w-4 shrink-0" />Delete guide
          </Button>
        </div>
      </details>
      <ConfirmDialog open={confirm() === "archive"} title="Archive this public guide?"
        description="Archiving unpublishes it: readers lose access right away. If you unarchive it later, it stays private until you publish it again."
        confirmLabel="Archive and unpublish" pending={pending() === "archive"} pendingLabel="Archiving…"
        onCancel={() => setConfirm(undefined)} onConfirm={() => void run("archive")} />
      <ConfirmDialog open={confirm() === "delete"} title="Move this guide to Trash?"
        description={props.publishedAt
          ? "It is unpublished right away, so readers lose access. You can restore it from Trash for 30 days; it stays private until you publish it again."
          : "You can restore it from Trash for 30 days."}
        confirmLabel={props.publishedAt ? "Unpublish and move to Trash" : "Move to Trash"} confirmTone="danger"
        pending={pending() === "delete"} pendingLabel="Deleting…"
        onCancel={() => setConfirm(undefined)} onConfirm={() => void run("delete")} />
    </>
  );
}
