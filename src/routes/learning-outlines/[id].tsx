import { useLocation, useParams } from "@solidjs/router";
import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { PublicDiscoverPage } from "../../components/discover/PublicDiscoverPage";
import { LearningOutlineBody } from "../../components/learning/publication/LearningOutlineBody";
import { Button } from "../../components/ui/Button";
import { FormAlert } from "../../components/ui/FormAlert";
import { LoadingPlaceholder } from "../../components/ui/LoadingPlaceholder";
import { ApiError } from "../../lib/api/errors";
import { publicLearningOutlinesApi, type PublicLearningOutline } from "../../lib/api/modules/learning-outlines.api";
import { publicLearningOutlinesPath } from "../../lib/discover/paths";

type Result = { id: string; outline: PublicLearningOutline } | { id: string; failure: "missing" | "error" };

export default function LearningOutlinePage() {
  const location = useLocation();
  const params = useParams();
  const [result, setResult] = createSignal<Result>();
  const [retry, setRetry] = createSignal(0);
  const current = () => {
    const loaded = result();
    return loaded?.id === params.id ? loaded : undefined;
  };
  const outline = () => {
    const loaded = current();
    return loaded && "outline" in loaded ? loaded.outline : undefined;
  };

  const failure = () => {
    const loaded = current();
    return loaded && "failure" in loaded ? loaded.failure : undefined;
  };

  createEffect(
    () => [params.id ?? "", retry()] as const,
    ([id]) => {
      setResult(undefined);
      if (!/^[0-9a-f-]{36}$/i.test(id)) {
        setResult({ id, failure: "missing" });
        return;
      }
      const controller = new AbortController();
      onCleanup(() => controller.abort());
      void publicLearningOutlinesApi.detail(id, controller.signal).then(
        (outline) => { if (!controller.signal.aborted) setResult({ id, outline }); },
        (error) => {
          if (controller.signal.aborted) return;
          const missing = error instanceof ApiError && (error.status === 404 || error.status === 400);
          setResult({ id, failure: missing ? "missing" : "error" });
        },
      );
    },
  );

  return (
    <PublicDiscoverPage title={outline()?.title ?? "Learning outline"}>
      <a class="text-sm font-medium text-brand underline-offset-4 hover:underline" href={`/learning-outlines${location.search}`}>Back to Learning Outlines</a>
      <Show when={!current()}><LoadingPlaceholder variant="block" /></Show>
      <Show when={current() && !outline()}>
        <div class="mt-6 space-y-3">
          <Show when={failure() === "missing"} fallback={
            <>
              <FormAlert>We couldn’t load this learning outline.</FormAlert>
              <Button variant="secondary" onClick={() => setRetry((value) => value + 1)}>Try again</Button>
            </>
          }><h1 class="text-page font-semibold">This learning outline is unavailable</h1></Show>
        </div>
      </Show>
      <Show when={outline()}>
        {(item) => (
          <article class="my-6 max-w-3xl space-y-6">
            <header class="space-y-2 border-b border-line pb-6 wrap-anywhere">
              <h1 class="break-words text-page font-semibold tracking-tight">{item().title}</h1>
              <p class="flex flex-wrap gap-3 text-sm text-muted">
                <a class="text-brand hover:underline" href={publicLearningOutlinesPath({ author: item().author.handle })}>{item().author.name} (@{item().author.handle})</a>
                <a class="capitalize hover:underline" href={publicLearningOutlinesPath({ topic: item().topicKey })}>{item().topicKey}</a>
              </p>
            </header>
            <LearningOutlineBody goal={item().goal} milestones={item().milestones} resources={item().resources} />
          </article>
        )}
      </Show>
    </PublicDiscoverPage>
  );
}
