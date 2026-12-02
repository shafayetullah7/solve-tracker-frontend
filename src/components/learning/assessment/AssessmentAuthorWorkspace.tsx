import { createEffect, createMemo, createSignal, For, onCleanup, onSettled, Show } from 'solid-js';
import { useBeforeLeave } from '@solidjs/router';
import type { ApiClient } from '../../../lib/api/client';
import { ApiError } from '../../../lib/api/errors';
import { useAuth } from '../../../lib/auth/context';
import {
  assessmentRecoveryKey, readAssessmentRecovery, removeAssessmentRecovery,
  saveAssessmentRecovery, type RecoveredAssessmentDraft,
} from '../../../lib/learning/assessment-draft-recovery';
import {
  createLearningAssessmentAuthorApi, type AuthorAssessment, type QuestionInput,
} from '../../../lib/api/modules/learning-assessment-author.api';
import { learningAssessmentPath, learningGuidePath } from '../../../lib/learning/paths';
import { Button } from '../../ui/Button';
import { FormAlert } from '../../ui/FormAlert';

type Editable = { key: string; question: QuestionInput };
type Kind = QuestionInput['kind'];
const kindOptions: { value: Kind; label: string }[] = [
  { value: 'single_choice', label: 'Single choice' },
  { value: 'multiple_choice', label: 'Multiple choice' },
  { value: 'true_false', label: 'True / false' },
  { value: 'numerical', label: 'Numerical' },
];

function fresh(kind: Kind): QuestionInput {
  if (kind === 'true_false') return {
    kind, prompt: { stem: '' }, gradingConfig: { correctValue: true }, points: 1,
  };
  if (kind === 'numerical') return {
    kind, prompt: { stem: '' }, gradingConfig: { correctValueScaled: 0, toleranceScaled: 0 }, points: 1,
  };
  const options = [
    { id: crypto.randomUUID(), label: 'Option A' },
    { id: crypto.randomUUID(), label: 'Option B' },
  ];
  if (kind === 'single_choice') return {
    kind, prompt: { stem: '' , options },
    gradingConfig: { correctOptionId: options[0].id }, points: 1,
  };
  return { kind, prompt: { stem: '', options },
    gradingConfig: { correctOptionIds: [options[0].id] }, points: 1 };
}

function readQuestions(row: AuthorAssessment): Editable[] {
  return row.draftQuestions.slice().sort((a, b) => a.position - b.position).map(q => {
    const parsed = q as unknown as { id: string } & QuestionInput;
    if (!['single_choice', 'multiple_choice', 'true_false', 'numerical'].includes(parsed.kind) ||
      typeof parsed.prompt?.stem !== 'string' ||
      !Number.isInteger(parsed.points) || parsed.points < 1 || parsed.points > 100)
      throw new Error('Unsupported draft question. Save is disabled until the assessment can be read correctly.');
    if (parsed.kind === 'single_choice' || parsed.kind === 'multiple_choice') {
      if (!Array.isArray(parsed.prompt.options) || parsed.prompt.options.length < 2 ||
        parsed.prompt.options.some(option => typeof option.id !== 'string' ||
          typeof option.label !== 'string')) throw new Error('Invalid saved options.');
    }
    return { key: q.id, question: {
      kind: parsed.kind, prompt: structuredClone(parsed.prompt),
      gradingConfig: structuredClone(parsed.gradingConfig), points: parsed.points,
    } as QuestionInput };
  });
}

function verify(questions: readonly QuestionInput[]): string | undefined {
  if (questions.length > 100) return 'An assessment can have at most 100 questions.';
  for (const [index, q] of questions.entries()) {
    const prefix = `Question ${index + 1}`;
    if (!q.prompt.stem.trim() || q.prompt.stem.length > 4000) return `${prefix}: enter a question (up to 4000 characters).`;
    if (!Number.isInteger(q.points) || q.points < 1 || q.points > 100) return `${prefix}: points must be 1–100.`;
    if (q.kind === 'single_choice' || q.kind === 'multiple_choice') {
      if (q.prompt.options.length < 2 || q.prompt.options.length > 20 ||
        q.prompt.options.some(option => !option.label.trim() || option.label.length > 500))
        return `${prefix}: provide 2–20 nonempty options.`;
      const ids = q.prompt.options.map(option => option.id);
      if (new Set(ids).size !== ids.length) return `${prefix}: duplicate option identity.`;
      const correct = q.kind === 'single_choice'
        ? [q.gradingConfig.correctOptionId] : q.gradingConfig.correctOptionIds;
      if (!correct.length || correct.some(id => !ids.includes(id)) ||
        new Set(correct).size !== correct.length)
        return `${prefix}: select valid correct answers.`;
    }
    if (q.kind === 'numerical' && (!Number.isSafeInteger(q.gradingConfig.correctValueScaled) ||
      !Number.isSafeInteger(q.gradingConfig.toleranceScaled) || q.gradingConfig.toleranceScaled < 0))
      return `${prefix}: enter valid numeric grading values.`;
  }
}

export function AssessmentAuthorWorkspace(props: {
  guideId: string; assessmentId: string; client: ApiClient;
}) {
  const api = createMemo(() => createLearningAssessmentAuthorApi(props.client));
  const auth = useAuth();
  const recoveryKey = () => {
    const ownerId = auth?.user()?.id;
    return ownerId ? assessmentRecoveryKey(ownerId, props.guideId, props.assessmentId) : undefined;
  };
  const [assessment, setAssessment] = createSignal<AuthorAssessment>();
  const [rows, setRows] = createSignal<Editable[]>([]);
  const [baseline, setBaseline] = createSignal('[]');
  const [selected, setSelected] = createSignal(0);
  const [state, setState] = createSignal<'loading' | 'ready' | 'error'>('loading');
  const [pending, setPending] = createSignal<'save' | 'publish' | 'rename'>();
  const [error, setError] = createSignal('');
  const [message, setMessage] = createSignal('');
  const [passing, setPassing] = createSignal('70');
  const [feedbackPolicy, setFeedbackPolicy] = createSignal<'never' | 'after_submit'>('after_submit');
  const [renameText, setRenameText] = createSignal('');
  const [reload, setReload] = createSignal(0);
  const [refreshing, setRefreshing] = createSignal(false);
  const [publishUncertain, setPublishUncertain] = createSignal(false);
  const [recovery, setRecovery] = createSignal<RecoveredAssessmentDraft>();
  const dirty = createMemo(() => JSON.stringify(rows().map(row => row.question)) !== baseline());
  const selectedRow = () => rows()[selected()];
  const current = () => selectedRow()?.question;
  let alive = true;
  // Keep the same idempotency key when a response is lost after a mutation
  // may already have committed. A different payload gets a fresh key.
  let saveRetry: { digest: string; operationId: string } | undefined;
  let publishRetry: { digest: string; operationId: string } | undefined;
  let discardRecoveryOnRefresh = false;
  let loadedOwnerRecoveryKey: string | undefined;

  createEffect(
    () => [props.guideId, props.assessmentId, props.client, recoveryKey(), reload()] as const,
    ([guideId, assessmentId, , ownerRecoveryKey]) => {
      const controller = new AbortController();
      // On a reload, keep the existing draft visible until the replacement
      // arrives. A failed refresh must not hide unsaved authoring work.
      const hadDraft = state() === 'ready' &&
        loadedOwnerRecoveryKey === ownerRecoveryKey &&
        Boolean(assessment()?.id === assessmentId);
      loadedOwnerRecoveryKey = ownerRecoveryKey;
      if (!hadDraft) {
        setAssessment(undefined);
        setRows([]);
        setBaseline('[]');
        setRecovery(undefined);
        setState('loading');
      }
      setRefreshing(hadDraft);
      setError('');
      setMessage('');
      void api().get(guideId, assessmentId, controller.signal).then(row => {
        if (!alive || controller.signal.aborted) return;
        const prepared = readQuestions(row);
        saveRetry = undefined;
        publishRetry = undefined;
        setPublishUncertain(false);
        setAssessment(row);
        if (discardRecoveryOnRefresh && ownerRecoveryKey) {
          removeAssessmentRecovery(ownerRecoveryKey);
        }
        discardRecoveryOnRefresh = false;
        setRecovery(ownerRecoveryKey ? readAssessmentRecovery(ownerRecoveryKey) : undefined);
        setRows(prepared);
        setBaseline(JSON.stringify(prepared.map(item => item.question)));
        setRenameText(row.title);
        setSelected(0);
        setRefreshing(false);
        setState('ready');
      }).catch(cause => {
        if (!alive || controller.signal.aborted) return;
        discardRecoveryOnRefresh = false;
        setError(cause instanceof Error ? cause.message : 'Unable to load assessment draft.');
        setRefreshing(false);
        if (!hadDraft) setState('error');
      });
      onCleanup(() => controller.abort());
    },
  );
  onCleanup(() => { alive = false; });

  // Only store private answer keys in tab-scoped storage and only when an
  // authenticated owner is known. Never replace an older recoverable copy
  // while it is awaiting an explicit restore/discard decision.
  createEffect(
    () => [state(), recovery(), recoveryKey(), assessment(), rows(), baseline()] as const,
    () => {
    if (state() !== 'ready' || recovery()) return;
    const key = recoveryKey();
    const row = assessment();
    if (!key || !row) return;
    const draft = rows().map(item => item.question);
    if (dirty()) saveAssessmentRecovery(key, row.draftFingerprint, draft);
    else removeAssessmentRecovery(key);
    },
  );

  function dismissRecovery() {
    const key = recoveryKey();
    if (key) removeAssessmentRecovery(key);
    setRecovery(undefined);
  }

  function restoreRecovery() {
    const saved = recovery();
    const row = assessment();
    if (!saved || !row || saved.fingerprint !== row.draftFingerprint) return;
    try {
      // Check the structure before allowing persisted browser data into the editor.
      const prepared = readQuestions({
        ...row,
        draftQuestions: saved.questions.map((question, position) => ({
          ...question,
          id: crypto.randomUUID(),
          position,
        })) as AuthorAssessment['draftQuestions'],
      });
      setRows(prepared);
      setSelected(0);
      setMessage('Recovered unsaved questions. Review and save them to the server.');
      dismissRecovery();
    } catch {
      setError('The recovered draft could not be read safely. Discard the copy to continue.');
    }
  }

  useBeforeLeave((event) => {
    if (!dirty() && !pending()) return;
    event.preventDefault();
    if (!pending() && window.confirm('Leave with unsaved assessment questions?')) event.retry(true);
  });
  onSettled(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!dirty() && !pending()) return;
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  });

  function replaceQuestion(question: QuestionInput) {
    if (pending()) return;
    setRows(previous => previous.map((entry, index) =>
      index === selected() ? { ...entry, question } : entry));
    setMessage('');
  }
  function setStem(value: string) {
    const q = current();
    if (!q) return;
    replaceQuestion({ ...q, prompt: { ...q.prompt, stem: value } } as QuestionInput);
  }
  function setPoints(value: number) {
    const q = current();
    if (q) replaceQuestion({ ...q, points: value });
  }
  function chooseKind(kind: Kind) {
    const previous = current();
    const next = fresh(kind);
    next.prompt.stem = previous?.prompt.stem ?? '';
    next.points = previous?.points ?? 1;
    replaceQuestion(next);
  }
  function add(kind: Kind) {
    if (rows().length >= 100 || pending()) return;
    const index = rows().length;
    setRows(previous => [...previous, { key: crypto.randomUUID(), question: fresh(kind) }]);
    setSelected(index);
  }
  function remove(index: number) {
    if (pending() || !window.confirm('Remove this draft question? Published attempts will not change.')) return;
    const selectedIndex = selected();
    setRows(previous => previous.filter((_row, i) => i !== index));
    // Keep the same selected question when a preceding question is removed.
    const nextIndex = index < selectedIndex ? selectedIndex - 1 : selectedIndex;
    setSelected(Math.max(0, Math.min(nextIndex, rows().length - 1)));
  }
  function move(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= rows().length || pending()) return;
    setRows(previous => {
      const copy = [...previous];
      const moved = copy[index];
      copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
    setSelected(target);
  }
  function setOptionLabel(id: string, label: string) {
    const q = current();
    if (!q || (q.kind !== 'single_choice' && q.kind !== 'multiple_choice')) return;
    replaceQuestion({ ...q, prompt: { ...q.prompt, options: q.prompt.options.map(option =>
      option.id === id ? { ...option, label } : option) } } as QuestionInput);
  }
  function addOption() {
    const q = current();
    if (!q || (q.kind !== 'single_choice' && q.kind !== 'multiple_choice') ||
      q.prompt.options.length >= 20) return;
    replaceQuestion({ ...q, prompt: { ...q.prompt,
      options: [...q.prompt.options, { id: crypto.randomUUID(), label: '' }] } } as QuestionInput);
  }
  function removeOption(id: string) {
    const q = current();
    if (!q || (q.kind !== 'single_choice' && q.kind !== 'multiple_choice') ||
      q.prompt.options.length <= 2) return;
    const options = q.prompt.options.filter(option => option.id !== id);
    if (q.kind === 'single_choice') replaceQuestion({
      ...q, prompt: { ...q.prompt, options },
      gradingConfig: { correctOptionId: q.gradingConfig.correctOptionId === id
        ? options[0].id : q.gradingConfig.correctOptionId },
    });
    else replaceQuestion({ ...q, prompt: { ...q.prompt, options },
      gradingConfig: { correctOptionIds: q.gradingConfig.correctOptionIds.filter(value => value !== id) } });
  }
  function setSingleCorrect(id: string) {
    const q = current();
    if (q?.kind === 'single_choice') replaceQuestion({ ...q, gradingConfig: { correctOptionId: id } });
  }
  function toggleMultipleCorrect(id: string, on: boolean) {
    const q = current();
    if (q?.kind !== 'multiple_choice') return;
    const correctOptionIds = on ? [...q.gradingConfig.correctOptionIds, id]
      : q.gradingConfig.correctOptionIds.filter(value => value !== id);
    replaceQuestion({ ...q, gradingConfig: { correctOptionIds } });
  }

  async function save() {
    const row = assessment();
    if (!row || pending() || !dirty()) return;
    const problem = verify(rows().map(item => item.question));
    if (problem) { setError(problem); return; }
    setPending('save');
    setError('');
    setMessage('');
    const submitted = rows().map(item => structuredClone(item.question));
    const inputDigest = JSON.stringify(submitted);
    const retryDigest = JSON.stringify([row.id, row.draftFingerprint, submitted]);
    if (saveRetry?.digest !== retryDigest) {
      saveRetry = { digest: retryDigest, operationId: crypto.randomUUID() };
    }
    try {
      const result = await api().replaceQuestions(props.guideId, row.id,
        row.draftFingerprint, submitted, saveRetry.operationId);
      if (!alive) return;
      // Saving replaces draft question records. Reload assigned IDs only when
      // the user has not made further edits during the network request.
      saveRetry = undefined;
      publishRetry = undefined;
      setAssessment(result);
      if (JSON.stringify(rows().map(item => item.question)) === inputDigest) {
        const prepared = readQuestions(result);
        setRows(prepared);
        setBaseline(JSON.stringify(prepared.map(item => item.question)));
        setSelected(Math.min(selected(), Math.max(0, prepared.length - 1)));
        setMessage('Draft questions saved.');
      } else {
        // Use the acknowledged data as baseline, but keep newer unsaved edits.
        setBaseline(JSON.stringify(submitted));
        setMessage('Saved; newer edits remain unsaved.');
      }
    } catch (cause) {
      if (!alive) return;
      if (cause instanceof ApiError && cause.status === 409) saveRetry = undefined;
      setError(cause instanceof ApiError && cause.status === 409
        ? 'Draft changed in another session. Your edits are still here; copy them before reloading.'
        : cause instanceof Error ? cause.message : 'Unable to save draft.');
    } finally {
      if (alive) setPending(undefined);
    }
  }
  async function publish() {
    const row = assessment();
    if (!row || pending() || dirty() || rows().length === 0) return;
    const basisPoints = Number(passing()) * 100;
    if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10000) {
      setError('Passing threshold must be from 0 to 100%.'); return;
    }
    if (!window.confirm('Publish a new immutable revision? Existing attempts will retain their original questions.')) return;
    const retryDigest = JSON.stringify([row.id, row.draftFingerprint, basisPoints, feedbackPolicy()]);
    if (publishRetry?.digest !== retryDigest) {
      publishRetry = { digest: retryDigest, operationId: crypto.randomUUID() };
    }
    setPending('publish');
    setError('');
    try {
      const result = await api().publish(props.guideId, row.id, basisPoints, feedbackPolicy(),
        row.draftFingerprint, publishRetry.operationId);
      if (alive) {
        publishRetry = undefined;
        setPublishUncertain(false);
        setAssessment(result);
        setMessage('Published. Learners can now start a new attempt.');
      }
    } catch (cause) {
      if (alive) {
        if (cause instanceof ApiError && cause.status === 409) publishRetry = undefined;
        // An ambiguous transport/server failure might mean the operation
        // committed. Do not permit editing the retry payload until a fresh
        // server read reconciles it.
        const uncertain = !(cause instanceof ApiError) ||
          cause.kind === 'network' || cause.kind === 'timeout' ||
          (cause.status !== undefined && cause.status >= 500);
        setPublishUncertain(uncertain);
        setError(cause instanceof Error ? cause.message : 'Could not publish assessment.');
      }
    } finally {
      if (alive) setPending(undefined);
    }
  }
  async function rename() {
    const row = assessment();
    const title = renameText().trim();
    if (!row || pending() || !title || title === row.title) return;
    setPending('rename');
    setError('');
    try {
      const updated = await api().rename(props.guideId, row.id, title, crypto.randomUUID());
      if (alive) { setAssessment(updated); setMessage('Assessment renamed.'); }
    } catch (cause) {
      if (alive) setError(cause instanceof Error ? cause.message : 'Could not rename assessment.');
    } finally {
      if (alive) setPending(undefined);
    }
  }
  function options() {
    const q = current();
    return q && (q.kind === 'single_choice' || q.kind === 'multiple_choice')
      ? q.prompt.options : [];
  }
  function trueFalseAnswer() {
    const question = current();
    return question?.kind === 'true_false' ? question.gradingConfig.correctValue : true;
  }
  function numericCorrect() {
    const question = current();
    return question?.kind === 'numerical' ? question.gradingConfig.correctValueScaled / 100 : 0;
  }
  function numericTolerance() {
    const question = current();
    return question?.kind === 'numerical' ? question.gradingConfig.toleranceScaled / 100 : 0;
  }
  function numericUnit() {
    const question = current();
    return question?.kind === 'numerical' ? question.prompt.unit ?? '' : '';
  }

  function correct(id: string) {
    const q = current();
    return q?.kind === 'single_choice' ? q.gradingConfig.correctOptionId === id
      : q?.kind === 'multiple_choice' ? q.gradingConfig.correctOptionIds.includes(id) : false;
  }

  return (
    <div class="space-y-6">
      <a class="text-sm text-brand hover:underline" href={learningGuidePath(props.guideId)}>← Guide overview</a>
      <Show when={state() === 'loading'}><p role="status" class="text-sm text-muted">Loading assessment draft…</p></Show>
      <Show when={error()}>{text => <FormAlert variant="error">{text()}</FormAlert>}</Show>
      <Show when={state() === 'error'}>
        <Button variant="secondary" onClick={() => setReload(value => value + 1)}>Retry loading</Button>
      </Show>
      <Show when={state() === 'ready' && assessment()}>
        <Show when={recovery()}>
          {(saved) => (
            <div role="status" class="space-y-2 rounded-panel border border-line bg-surface-muted p-4">
              <p class="font-medium">Unsaved questions were found in this browser tab.</p>
              <p class="text-sm text-muted">
                {saved().fingerprint === assessment()?.draftFingerprint
                  ? 'Restore them to the editor or discard this browser copy.'
                  : 'The server draft has changed since this copy was saved. To prevent overwriting newer work, this copy cannot be restored automatically.'}
              </p>
              <div class="flex flex-wrap gap-2">
                <Button variant="secondary" disabled={saved().fingerprint !== assessment()?.draftFingerprint}
                  onClick={restoreRecovery}>Restore unsaved questions</Button>
                <Button variant="ghost" onClick={dismissRecovery}>Discard browser copy</Button>
              </div>
            </div>
          )}
        </Show>
        <header class="space-y-3">
          <p class="text-xs font-semibold uppercase tracking-widest text-muted">Assessment authoring · Private guide</p>
          <h1 class="text-3xl font-semibold tracking-tight">{assessment()?.title}</h1>
          <p class="text-sm text-muted">{assessment()?.activeRevisionId
            ? 'A published revision is active. Your edits remain draft-only until republished.'
            : 'This assessment has not yet been published.'}</p>
          <div class="flex flex-wrap items-end gap-2">
            <label class="space-y-1 text-sm">Title
              <input class="ui-field block min-w-0 w-72 max-w-full" maxlength={200}
                value={renameText()} onInput={event => setRenameText(event.currentTarget.value)} />
            </label>
            <Button variant="secondary" onClick={() => void rename()}
              disabled={Boolean(pending()) || !renameText().trim() || renameText().trim() === assessment()?.title}>Rename</Button>
            <Show when={assessment()?.activeRevisionId}>
              <a class="ui-button" data-variant="secondary"
                href={learningAssessmentPath(props.guideId, props.assessmentId)}>Open learner view</a>
            </Show>
          </div>
        </header>
        <Show when={message()}>{text => <p role="status" class="text-sm text-success">{text()}</p>}</Show>
        <div class="grid gap-5 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <aside class="min-w-0 space-y-3 rounded-panel border border-line bg-surface p-4" aria-label="Draft questions">
            <div class="flex items-center justify-between gap-2">
              <h2 class="font-semibold">Questions ({rows().length})</h2>
              <span class="text-xs text-muted">{dirty() ? 'Unsaved changes' : 'Saved draft'}</span>
            </div>
            <ol class="space-y-2">
              <For each={rows()}>{(entry, index) =>
                <li>
                  <button type="button" class="w-full rounded-control border border-line px-3 py-2 text-left text-sm hover:border-brand"
                    aria-current={selected() === index() ? 'true' : undefined}
                    onClick={() => setSelected(index())}>
                    <span class="font-semibold">{index() + 1}. {entry.question.kind.replaceAll('_', ' ')}</span>
                    <span class="mt-1 block truncate text-muted">{entry.question.prompt.stem || 'New question'}</span>
                  </button>
                </li>
              }</For>
            </ol>
            <div class="flex flex-wrap gap-2">
              <For each={kindOptions}>{kind =>
                <Button variant="secondary" disabled={Boolean(pending()) || rows().length >= 100}
                  onClick={() => add(kind.value)}>+ {kind.label}</Button>
              }</For>
            </div>
          </aside>
          <section class="min-w-0 rounded-panel border border-line bg-surface p-5" aria-label="Question editor">
            <fieldset class="min-w-0 border-0 p-0" disabled={Boolean(pending())}>
            <Show when={current()} fallback={<p class="text-sm text-muted">Add a question to begin authoring.</p>}>
              {(question) => <>
                <div class="mb-4 flex flex-wrap justify-between gap-2">
                  <h2 class="text-lg font-semibold">Question {selected() + 1}</h2>
                  <div class="flex flex-wrap gap-2">
                    <Button variant="ghost" disabled={selected() === 0 || Boolean(pending())}
                      onClick={() => move(selected(), -1)}>Move up</Button>
                    <Button variant="ghost" disabled={selected() === rows().length - 1 || Boolean(pending())}
                      onClick={() => move(selected(), 1)}>Move down</Button>
                    <Button variant="danger" disabled={Boolean(pending())}
                      onClick={() => remove(selected())}>Remove</Button>
                  </div>
                </div>
                <div class="space-y-4">
                  <label class="block space-y-1 text-sm">Question type
                    <select class="ui-field block w-full" value={question().kind}
                      onChange={event => chooseKind(event.currentTarget.value as Kind)}>
                      <For each={kindOptions}>{kind => <option value={kind.value}>{kind.label}</option>}</For>
                    </select>
                  </label>
                  <label class="block space-y-1 text-sm">Question prompt
                    <textarea class="ui-field block min-h-28 w-full" maxlength={4000}
                      value={question().prompt.stem}
                      onInput={event => setStem(event.currentTarget.value)} />
                  </label>
                  <label class="block space-y-1 text-sm">Points
                    <input class="ui-field block w-28" type="number" min="1" max="100" step="1"
                      value={question().points}
                      onInput={event => setPoints(Number(event.currentTarget.value))} />
                  </label>
                  <Show when={question().kind === 'single_choice' || question().kind === 'multiple_choice'}>
                    <fieldset class="space-y-3">
                      <legend class="font-semibold">Answer options</legend>
                      <p class="text-xs text-muted">Select the correct answer(s). These are kept private from learners.</p>
                      <For each={options()}>{option =>
                        <div class="flex items-center gap-2">
                          <input type={question().kind === 'single_choice' ? 'radio' : 'checkbox'}
                            name={question().kind === 'single_choice' ? 'correct-choice' : undefined}
                            checked={correct(option.id)}
                            aria-label={`Correct answer: ${option.label || 'Unnamed option'}`}
                            onChange={event => question().kind === 'single_choice'
                              ? setSingleCorrect(option.id)
                              : toggleMultipleCorrect(option.id, event.currentTarget.checked)} />
                          <input class="ui-field min-w-0 flex-1" maxlength={500}
                            aria-label="Option text" value={option.label}
                            onInput={event => setOptionLabel(option.id, event.currentTarget.value)} />
                          <Button variant="ghost" disabled={options().length <= 2}
                            onClick={() => removeOption(option.id)}>Remove option</Button>
                        </div>
                      }</For>
                      <Button variant="secondary" disabled={options().length >= 20}
                        onClick={addOption}>Add option</Button>
                    </fieldset>
                  </Show>
                  <Show when={question().kind === 'true_false'}>
                    <fieldset class="space-y-2">
                      <legend class="font-semibold">Correct answer</legend>
                      <For each={[true, false]}>{value =>
                        <label class="mr-5 inline-flex items-center gap-2 text-sm">
                          <input type="radio" name="correct-boolean"
                            checked={trueFalseAnswer() === value}
                            onChange={() => {
                              const q = current();
                              if (q?.kind === 'true_false')
                                replaceQuestion({ ...q, gradingConfig: { correctValue: value } });
                            }} />
                          {value ? 'True' : 'False'}
                        </label>
                      }</For>
                    </fieldset>
                  </Show>
                  <Show when={question().kind === 'numerical'}>
                    <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label class="space-y-1 text-sm">Correct value
                        <input class="ui-field block w-full" type="number" step="0.01"
                          value={numericCorrect()}
                          onInput={event => {
                            const q = current();
                            if (q?.kind === 'numerical') replaceQuestion({ ...q, gradingConfig: {
                              ...q.gradingConfig, correctValueScaled: Math.round(Number(event.currentTarget.value) * 100),
                            } });
                          }} />
                      </label>
                      <label class="space-y-1 text-sm">Tolerance (+/-)
                        <input class="ui-field block w-full" type="number" min="0" step="0.01"
                          value={numericTolerance()}
                          onInput={event => {
                            const q = current();
                            if (q?.kind === 'numerical') replaceQuestion({ ...q, gradingConfig: {
                              ...q.gradingConfig, toleranceScaled: Math.round(Number(event.currentTarget.value) * 100),
                            } });
                          }} />
                      </label>
                      <label class="space-y-1 text-sm">Unit (optional)
                        <input class="ui-field block w-full" maxlength={64}
                          value={numericUnit()}
                          onInput={event => {
                            const q = current();
                            if (q?.kind === 'numerical') replaceQuestion({
                              ...q, prompt: { ...q.prompt, unit: event.currentTarget.value },
                            });
                          }} />
                      </label>
                    </div>
                  </Show>
                </div>
              </>}
            </Show>
            </fieldset>
          </section>
        </div>
        <footer class="space-y-3 border-t border-line pt-5">
          <div class="flex flex-wrap items-end gap-3">
            <Button disabled={!dirty() || Boolean(pending())} onClick={() => void save()}>
              {pending() === 'save' ? 'Saving…' : 'Save draft questions'}
            </Button>
            <Button variant="secondary" disabled={Boolean(pending()) || refreshing()}
              onClick={() => {
                if (dirty() && !window.confirm('Discard local unsaved questions and reload?')) return;
                discardRecoveryOnRefresh = dirty();
                setReload(value => value + 1);
              }}>{refreshing() ? 'Reloading…' : 'Reload draft'}</Button>
            <label class="space-y-1 text-sm">Passing score (%)
              <input disabled={Boolean(pending()) || publishUncertain()} class="ui-field block w-28" type="number" min="0" max="100" step="1"
                value={passing()} onInput={event => setPassing(event.currentTarget.value)} />
            </label>
            <label class="space-y-1 text-sm">Feedback
              <select disabled={Boolean(pending()) || publishUncertain()} class="ui-field block" value={feedbackPolicy()}
                onChange={event => setFeedbackPolicy(event.currentTarget.value as 'never' | 'after_submit')}>
                <option value="after_submit">After submission</option>
                <option value="never">Do not reveal answers</option>
              </select>
            </label>
            <Button variant="secondary" disabled={Boolean(pending()) || dirty() || rows().length === 0}
              onClick={() => void publish()}>
              {pending() === 'publish' ? 'Publishing…' : assessment()?.activeRevisionId
                ? 'Publish new revision' : 'Publish assessment'}
            </Button>
          </div>
          <Show when={publishUncertain()}>
            <p role="status" class="text-sm text-muted">
              Publication status could not be confirmed. Retry with the same settings or reload the draft to check the server before changing publication options.
            </p>
          </Show>
          <p class="text-xs text-muted">Publishing creates an immutable revision. Active learner attempts keep the revision they started with. Save changes before publishing.</p>
        </footer>
      </Show>
    </div>
  );
}
