import { Meta, Title } from '@solidjs/meta';
import { useNavigate, useParams } from '@solidjs/router';
import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js';
import { AppPageContainer } from '../../../../../components/app/AppPageContainer';
import { LearningFeatureGate } from '../../../../../components/learning/LearningFeatureGate';
import { Button } from '../../../../../components/ui/Button';
import { FormAlert } from '../../../../../components/ui/FormAlert';
import { useAuth } from '../../../../../lib/auth/context';
import { createLearningAssessmentAuthorApi, type ListedAssessment } from '../../../../../lib/api/modules/learning-assessment-author.api';
import { learningAssessmentAuthorPath, learningAssessmentPath, learningGuidePath } from '../../../../../lib/learning/paths';

export default function AssessmentAuthorLibraryPage() {
  const params = useParams<{ guideId: string }>();
  const auth = useAuth();
  const navigate = useNavigate();
  const api = createMemo(() => createLearningAssessmentAuthorApi(auth.productClient));
  const [items, setItems] = createSignal<ListedAssessment[]>([]);
  const [title, setTitle] = createSignal('');
  const [status, setStatus] = createSignal<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = createSignal('');
  const [pending, setPending] = createSignal(false);
  const [retry, setRetry] = createSignal(0);
  let alive = true;
  onCleanup(() => { alive = false; });

  createEffect(
    () => [auth.status(), params.guideId, retry()] as const,
    ([authStatus, guideId]) => {
      if (authStatus !== 'authenticated' || !guideId) return;
      const controller = new AbortController();
      setStatus('loading');
      setError('');
      void api().list(guideId, controller.signal).then(rows => {
        if (!alive || controller.signal.aborted) return;
        setItems(rows);
        setStatus('ready');
      }).catch(cause => {
        if (controller.signal.aborted || !alive) return;
        setError(cause instanceof Error ? cause.message : 'Unable to load assessments.');
        setStatus('error');
      });
      onCleanup(() => controller.abort());
    },
  );

  async function create() {
    const guideId = params.guideId;
    const name = title().trim();
    if (!name || pending()) return;
    setPending(true);
    setError('');
    try {
      const result = await api().create(guideId, name, crypto.randomUUID());
      if (alive && params.guideId === guideId) navigate(learningAssessmentAuthorPath(guideId, result.id));
    } catch (cause) {
      if (alive) setError(cause instanceof Error ? cause.message : 'Could not create assessment.');
    } finally {
      if (alive) setPending(false);
    }
  }

  return (
    <LearningFeatureGate>
      <Title>Assessment authoring</Title>
      <Meta name="robots" content="noindex" />
      <AppPageContainer layout="wide">
        <div class="space-y-6">
          <a class="text-sm text-brand hover:underline" href={learningGuidePath(params.guideId)}>← Guide overview</a>
          <header class="space-y-2">
            <p class="text-xs font-semibold uppercase tracking-widest text-muted">Private learning · Authoring</p>
            <h1 class="text-3xl font-semibold">Assessments</h1>
            <p class="text-sm text-muted">Create objective questions and publish revisions. Draft grading keys stay private.</p>
          </header>
          <Show when={error()}>{value => <FormAlert variant="error">{value()}</FormAlert>}</Show>
          <section class="space-y-3 rounded-panel border border-line bg-surface p-5">
            <h2 class="text-lg font-semibold">New assessment</h2>
            <form class="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); void create(); }}>
              <label class="min-w-0 flex-1 space-y-1 text-sm">Assessment title
                <input class="ui-field block w-full" maxlength={200} value={title()}
                  placeholder="e.g. Embedded Rust fundamentals"
                  onInput={event => setTitle(event.currentTarget.value)} />
              </label>
              <Button type="submit" disabled={pending() || !title().trim()}>
                {pending() ? 'Creating…' : 'Create assessment'}
              </Button>
            </form>
          </section>
          <Show when={status() === 'loading'}><p role="status">Loading assessments…</p></Show>
          <Show when={status() === 'error'}>
            <Button variant="secondary" onClick={() => setRetry(value => value + 1)}>Try again</Button>
          </Show>
          <Show when={status() === 'ready'}>
            <section class="space-y-3" aria-label="Guide assessments">
              <h2 class="text-xl font-semibold">Existing assessments ({items().length})</h2>
              <Show when={items().length === 0}>
                <p class="rounded-panel border border-dashed border-line p-5 text-sm text-muted">
                  No assessments yet. Create one above to start writing questions.
                </p>
              </Show>
              <ul class="divide-y divide-line rounded-panel border border-line bg-surface">
                <For each={items()}>{item =>
                  <li class="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div class="min-w-0">
                      <h3 class="font-semibold">{item.title}</h3>
                      <p class="text-xs text-muted">{item.questionCount} draft questions · {item.activeRevisionId ? 'Published' : 'Draft only'}</p>
                    </div>
                    <div class="flex flex-wrap gap-2">
                      <a class="ui-button" data-variant="secondary" href={learningAssessmentAuthorPath(params.guideId, item.id)}>Edit questions</a>
                      <Show when={item.activeRevisionId}>
                        <a class="ui-button" data-variant="ghost" href={learningAssessmentPath(params.guideId, item.id)}>Learner view</a>
                      </Show>
                    </div>
                  </li>
                }</For>
              </ul>
            </section>
          </Show>
        </div>
      </AppPageContainer>
    </LearningFeatureGate>
  );
}
