import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { IconGlobe, IconLock } from "../../../icons";
import { publicLearningApi } from "../../../lib/api/modules/public-learning.api";
import { publicGuidePath } from "../../../lib/learning/paths";
import { Badge } from "../../ui/Badge";
import { Button } from "../../ui/Button";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { FormAlert } from "../../ui/FormAlert";

type Props = {
  guideId: string;
  publishedAt: string | null;
  archived: boolean;
  draftCount: number;
  /** Publishes or unpublishes; rejects with a user-readable error. */
  onSetPublished: (published: boolean) => Promise<void>;
};

/** Private/public state of a guide, with publish, share and unpublish actions. */
export function GuideVisibilityPanel(props: Props) {
  const [confirm, setConfirm] = createSignal<"publish" | "unpublish">();
  const [pending, setPending] = createSignal(false);
  const [error, setError] = createSignal<string>();
  const [notice, setNotice] = createSignal<string>();
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  onCleanup(() => clearTimeout(noticeTimer));

  const isPublic = () => props.publishedAt !== null;

  // Readers count lessons (steps with content outside drafts), not steps, so
  // show the public number rather than leave authors to reconcile the two.
  const [readerLessons, setReaderLessons] = createSignal<number>();
  createEffect(
    () => (isPublic() ? `${props.guideId}:${props.draftCount}` : undefined),
    (key) => {
      setReaderLessons(undefined);
      if (!key) return;
      const controller = new AbortController();
      publicLearningApi.guide(props.guideId, controller.signal).then(
        (guide) => setReaderLessons(guide.lessonCount),
        () => undefined,
      );
      return () => controller.abort();
    },
  );
  const publicUrl = () => new URL(publicGuidePath(props.guideId), window.location.origin).href;

  function announce(message: string) {
    setNotice(message);
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => setNotice(undefined), 4000);
  }

  async function apply(published: boolean) {
    if (pending()) return;
    setPending(true);
    setError(undefined);
    try {
      await props.onSetPublished(published);
      setConfirm(undefined);
      announce(published ? "Your guide is public." : "Your guide is private again.");
    } catch (cause) {
      setConfirm(undefined);
      setError(cause instanceof Error ? cause.message : "Could not change who can see this guide.");
    } finally {
      setPending(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl());
      announce("Link copied.");
    } catch {
      setError("Couldn’t copy the link. Copy it from the address bar after opening the public guide.");
    }
  }

  return (
    <section aria-labelledby="guide-visibility-heading" class="space-y-3 rounded-panel border border-line bg-surface p-5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h2 id="guide-visibility-heading" class="text-base font-semibold">Visibility</h2>
        <Badge tone={isPublic() ? "success" : "neutral"}>
          <span class="inline-flex items-center gap-1.5">
            <Show when={isPublic()} fallback={<IconLock class="h-3.5 w-3.5" />}><IconGlobe class="h-3.5 w-3.5" /></Show>
            {isPublic() ? "Public" : "Private"}
          </span>
        </Badge>
      </div>

      <Show when={isPublic()} fallback={
        <>
          <p class="text-sm text-muted">
            {props.archived ? "Archived guides stay private. Restore this guide to publish it." : "Only you can see this guide."}
          </p>
          <Show when={!props.archived}>
            <Button onClick={() => setConfirm("publish")} disabled={pending()}>Publish</Button>
          </Show>
        </>
      }>
        <p class="text-sm text-muted">Anyone with the link can read this guide, and it’s listed in Learning. Saved changes are visible to readers.</p>
        <Show when={readerLessons() !== undefined}>
          <p class="text-sm text-muted">
            Readers see {readerLessons()} {readerLessons() === 1 ? "lesson" : "lessons"}: the steps that have content and aren’t drafts.
          </p>
        </Show>
        <Show when={props.draftCount > 0}>
          <p class="text-sm text-muted">{props.draftCount} draft {props.draftCount === 1 ? "step is" : "steps are"} hidden from readers.</p>
        </Show>
        <div class="flex flex-wrap gap-2">
          <a class="ui-button" data-variant="primary" href={publicGuidePath(props.guideId)}><IconGlobe class="h-4 w-4 shrink-0" />View public guide</a>
          <Button variant="secondary" onClick={() => void copyLink()}>Copy link</Button>
        </div>
        <div class="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
          <span class="text-sm text-muted">Want it private again?</span>
          <Button variant="ghost" onClick={() => setConfirm("unpublish")} disabled={pending()}><IconLock class="h-4 w-4 shrink-0" />Unpublish</Button>
        </div>
      </Show>

      <p role="status" class="min-h-5 text-sm text-success">{notice()}</p>
      <Show when={error()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>

      <ConfirmDialog open={confirm() === "publish"} title="Publish this guide?"
        description="Anyone with the link can read it without signing in, and it will appear in the public Learning catalog. Readers always see your latest saved changes. Mark a step as Draft to keep it hidden while you work on it."
        confirmLabel="Publish" pending={pending()} pendingLabel="Publishing…"
        onCancel={() => setConfirm(undefined)} onConfirm={() => void apply(true)} />
      <ConfirmDialog open={confirm() === "unpublish"} title="Unpublish this guide?"
        description="Readers lose access right away and the guide leaves the Learning catalog. You can publish it again at any time; its link stays the same."
        confirmLabel="Unpublish" pending={pending()} pendingLabel="Unpublishing…"
        onCancel={() => setConfirm(undefined)} onConfirm={() => void apply(false)} />
    </section>
  );
}
