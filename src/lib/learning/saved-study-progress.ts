import { createEffect, createMemo, createSignal, onCleanup } from "solid-js";
import { createStudyGuideSavesApi, type SavedGuideProgress } from "../api/modules/study-guide-saves.api";
import { useAuth } from "../auth/context";

export function createSavedStudyProgress(guideId: () => string | undefined, lessonId: () => string | undefined) {
  const auth = useAuth();
  const api = createStudyGuideSavesApi(auth.productClient);
  const scope = createMemo(() => {
    const user = auth.status() === "authenticated" ? auth.user() : undefined;
    const id = guideId();
    return user && id ? `${user.id}/${id}` : undefined;
  });

  const [state, setState] = createSignal<{ key: string; progress?: SavedGuideProgress; failed?: boolean }>();
  const [error, setError] = createSignal<string>();
  const [notice, setNotice] = createSignal<string>();
  const [busy, setBusy] = createSignal(false);
  const [retry, setRetry] = createSignal(0);
  const current = () => state()?.key === scope() ? state() : undefined;
  const progress = () => current()?.progress;
  let request: AbortController | undefined;
  let lastResume: string | undefined;

  createEffect(() => [scope(), guideId(), retry()] as const, ([key, id]) => {
    request?.abort();
    request = undefined;
    setState(undefined);
    setBusy(false);
    setError(undefined);
    setNotice(undefined);
    lastResume = undefined;
    if (!key || !id) return;
    const load = new AbortController();
    onCleanup(() => { load.abort(); request?.abort(); });
    void api.status(id, load.signal).then(
      (result) => { if (!load.signal.aborted) setState({ key, progress: result }); },
      () => { if (!load.signal.aborted) setState({ key, failed: true }); },
    );
  });

  async function write(key: string, id: string, lesson?: string, complete?: boolean) {
    if (request) return;
    const pending = new AbortController();
    request = pending;
    setBusy(true);
    setError(undefined);
    if (complete !== undefined || !lesson) setNotice(undefined);
    try {
      const saved = lesson ? await api.progress(id, { lessonId: lesson, complete }, pending.signal) : await api.save(id, pending.signal);
      if (pending.signal.aborted || scope() !== key) return;
      setState({ key, progress: saved });
      if (!lesson) setNotice("Guide saved.");
      if (complete !== undefined) setNotice(complete ? "Step marked complete." : "Step marked incomplete.");
    } catch {
      if (!pending.signal.aborted) setError("We couldn’t save your study progress. Try again.");
    } finally {
      if (request === pending) request = undefined;
      if (!pending.signal.aborted) setBusy(false);
    }
  }

  createEffect(() => [scope(), guideId(), lessonId(), progress(), busy()] as const,
    ([key, id, lesson, saved, writing]) => {
      if (!lesson) lastResume = undefined;
      if (!key || !id || !lesson || !saved?.saved || writing) return;
      const visit = `${key}/${lesson}`;
      if (saved.resumeLessonId === lesson) {
        lastResume = visit;
        return;
      }
      if (lastResume === visit) return;
      lastResume = visit;
      void write(key, id, lesson);
    });

  function update(complete?: boolean) {
    const key = scope();
    const id = guideId();
    const lesson = complete === undefined ? undefined : lessonId();
    if (key && id && (complete === undefined || lesson)) void write(key, id, lesson, complete);
  }

  return {
    authStatus: auth.status,
    progress,
    failure: () => current()?.failed,
    retry: () => setRetry((value) => value + 1),
    busy,
    error,
    notice,
    save: () => update(),
    complete: (value: boolean) => update(value),
  };
}
