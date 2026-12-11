import { Meta, Title } from "@solidjs/meta";
import { useLocation } from "@solidjs/router";
import { createEffect, createSignal, For, onCleanup, Show } from "solid-js";
import { AppPageContainer } from "../../../components/app/AppPageContainer";
import { WorkspaceContentState } from "../../../components/app/WorkspaceContentState";
import { LearningPageHeader } from "../../../components/learning/LearningPageHeader";
import { Button } from "../../../components/ui/Button";
import { FormAlert } from "../../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../../components/ui/LoadingPlaceholder";
import { createStudyGuideSavesApi, type SavedGuidePage } from "../../../lib/api/modules/study-guide-saves.api";
import { useAuth } from "../../../lib/auth/context";
import { publicStudyGuidePath, publicStudyGuidesPath } from "../../../lib/discover/paths";
import { learningLibraryPath, learningSavedGuidesPath } from "../../../lib/learning/paths";

export default function SavedStudyGuidesPage() {
  const auth = useAuth();
  const api = createStudyGuideSavesApi(auth.productClient);
  const location = useLocation();
  const after = () => new URLSearchParams(location.search).get("after") ?? undefined;
  const owner = () => auth.status() === "authenticated" ? auth.user()?.id : undefined;
  const [result, setResult] = createSignal<{ owner: string; after?: string; page?: SavedGuidePage }>();
  const [retry, setRetry] = createSignal(0);
  const [confirm, setConfirm] = createSignal<string>();
  const [error, setError] = createSignal<string>();
  const [busy, setBusy] = createSignal(false);
  const current = () => result()?.owner === owner() && result()?.after === after() ? result() : undefined;
  let removal: AbortController | undefined;

  createEffect(() => [owner(), after(), retry()] as const, ([userId, cursor]) => {
    setResult(undefined);
    setConfirm(undefined);
    setError(undefined);
    setBusy(false);
    if (!userId) return;
    const request = new AbortController();
    onCleanup(() => { request.abort(); removal?.abort(); removal = undefined; });
    void api.list(cursor, request.signal).then(
      (page) => { if (!request.signal.aborted) setResult({ owner: userId, after: cursor, page }); },
      () => { if (!request.signal.aborted) setResult({ owner: userId, after: cursor }); },
    );
  });

  async function remove(id: string) {
    if (removal) return;
    const request = new AbortController();
    removal = request;
    setBusy(true);
    setError(undefined);
    try {
      await api.remove(id, request.signal);
      if (!request.signal.aborted) setRetry((value) => value + 1);
    } catch {
      if (!request.signal.aborted) setError("We couldn’t remove this guide. Try again.");
    } finally {
      if (removal === request) removal = undefined;
      if (!request.signal.aborted) setBusy(false);
    }
  }

  return (
    <AppPageContainer layout="wide">
      <Title>Saved public guides — Practice</Title>
      <Meta name="robots" content="noindex" />
      <LearningPageHeader class="mb-6" title="Saved public guides" backHref={learningLibraryPath()} backLabel="Study guides"
        description="Pick up where you left off in guides you saved from the public Learning catalog."
        actions={<a class="ui-button" data-variant="secondary" href={publicStudyGuidesPath()}>Browse Learning</a>} />
      <Show when={error()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
      <Show when={!current()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={current() && !current()?.page}>
        <WorkspaceContentState kind="error" title="Could not load saved guides"
          actions={<Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button>} />
      </Show>
      <Show when={current()?.page}>{(page) => (
        <>
          <Show when={page().items.length} fallback={
            <WorkspaceContentState title="No saved guides here"
              description="Save a guide from Learning to keep your place and track completed steps." />
          }>
            <ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              <For each={page().items}>{(item) => (
                <li class="min-w-0 space-y-3 rounded-panel border border-line bg-surface p-5 wrap-anywhere">
                  <h2 class="text-section font-semibold">{item.title ?? "Guide unavailable"}</h2>
                  <Show when={item.title} fallback={<p class="text-sm text-muted">This guide is currently unpublished.</p>}>
                    <p class="text-sm text-muted">{item.author} · {item.completed} of {item.total} steps complete</p>
                    <a class="ui-button" data-variant="primary" href={publicStudyGuidePath(item.id, item.resumeLessonId ?? undefined)}>
                      {item.resumeLessonId ? "Resume studying" : "Open guide"}
                    </a>
                  </Show>
                  <Show when={confirm() === item.id} fallback={
                    <Button variant="ghost" disabled={busy()} onClick={() => setConfirm(item.id)}>Remove</Button>
                  }>
                    <p class="text-sm text-muted">Remove this guide and its saved progress?</p>
                    <div class="flex flex-wrap gap-2">
                      <Button variant="danger" disabled={busy()} onClick={() => void remove(item.id)}>Confirm removal</Button>
                      <Button variant="secondary" disabled={busy()} onClick={() => setConfirm(undefined)}>Cancel</Button>
                    </div>
                  </Show>
                </li>
              )}</For>
            </ul>
          </Show>
          <nav class="mt-6 flex flex-wrap gap-3" aria-label="Saved guide pages">
            <Show when={after()}><a class="ui-button" data-variant="secondary" href={learningSavedGuidesPath()}>First page</a></Show>
            <Show when={page().next}>{(cursor) => (
              <a class="ui-button" data-variant="secondary" href={`${learningSavedGuidesPath()}?after=${encodeURIComponent(cursor())}`}>Next page</a>
            )}</Show>
          </nav>
        </>
      )}</Show>
    </AppPageContainer>
  );
}
