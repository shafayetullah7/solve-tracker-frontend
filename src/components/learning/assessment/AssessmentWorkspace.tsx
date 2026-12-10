import { createMemo, createSignal, For, onCleanup, onSettled, Show } from "solid-js";
import { useBeforeLeave } from "@solidjs/router";
import { createLearningAssessmentsApi, type AttemptResponse } from "../../../lib/api/modules/learning-assessments.api";
import type { ApiClient } from "../../../lib/api/client";
import { learningGuidePath, learningStudyPath } from "../../../lib/learning/paths";
import { Button } from "../../ui/Button";
import { LearningPageHeader } from "../LearningPageHeader";
import { FormAlert } from "../../ui/FormAlert";
import { ProgressBar } from "../../ui/ProgressBar";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { LoadingPlaceholder } from "../../ui/LoadingPlaceholder";

export type AssessmentWorkspaceProps = {
  guideId: string;
  assessmentId: string;
  returnNodeId?: string;
  client: ApiClient;
};

type Question = AttemptResponse["questions"][number];
type Answer = { selectedOptionId: string } | { selectedOptionIds: string[] } | { value: boolean } | { valueScaled: number } | null;

function questionStem(question: Question): string {
  const stem: unknown = question.prompt.stem;
  return typeof stem === "string" ? stem : "Question";
}

function options(question: Question): { id: string; label: string }[] {
  return Array.isArray(question.prompt.options) ? question.prompt.options.filter((item): item is { id: string; label: string } => Boolean(item && typeof item.id === "string" && typeof item.label === "string")) : [];
}

function responseOf(row: AttemptResponse | undefined, id: string): Answer {
  return (row?.answers.find((answer) => answer.questionId === id)?.response ?? null) as Answer;
}

function answered(answer: Answer): boolean {
  return answer !== null && (!("selectedOptionIds" in answer) || answer.selectedOptionIds.length > 0);
}

function answerText(question: Question, answer: Answer): string {
  if (!answered(answer) || !answer) return "Unanswered";
  if ("value" in answer) return answer.value ? "True" : "False";
  if ("valueScaled" in answer) return String(answer.valueScaled / 100);
  const ids = "selectedOptionId" in answer ? [answer.selectedOptionId] : answer.selectedOptionIds;
  return ids.map((id) => options(question).find((option) => option.id === id)?.label ?? "Unavailable option").join(", ");
}

const kindLabels: Record<Question["kind"], string> = {
  single_choice: "Select one answer",
  multiple_choice: "Select all that apply",
  true_false: "True or false",
  numerical: "Numerical response",
};

export function AssessmentWorkspace(props: AssessmentWorkspaceProps) {
  const api = createMemo(() => createLearningAssessmentsApi(props.client));
  const [attempt, setAttempt] = createSignal<AttemptResponse>();
  const [activeIndex, setActiveIndex] = createSignal(0);
  const [draft, setDraft] = createSignal<Answer>(null);
  const [numeric, setNumeric] = createSignal("");
  const [error, setError] = createSignal<string>();
  const [pending, setPending] = createSignal<"start" | "save" | "submit">();
  const [confirmOpen, setConfirmOpen] = createSignal(false);
  const [review, setReview] = createSignal(false);
  const [mobileNavigator, setMobileNavigator] = createSignal(false);
  let navigatorToggle: HTMLButtonElement | undefined;
  let questionHeading: HTMLHeadingElement | undefined;
  let alive = true;
  let controller: AbortController | undefined;
  let answerOperation: { key: string; id: string } | undefined;
  let submitOperation: string | undefined;

  const questions = createMemo(() => (attempt()?.questions ?? []).slice().sort((a, b) => a.position - b.position));
  const active = () => questions()[activeIndex()];
  const finalized = () => attempt()?.status === "finalized";
  const saved = () => responseOf(attempt(), active()?.id ?? "");
  const dirty = () => {
    const answer = saved();
    return active()?.kind === "numerical"
      ? numeric() !== (answer && "valueScaled" in answer ? String(answer.valueScaled / 100) : "")
      : JSON.stringify(draft()) !== JSON.stringify(answer);
  };
  const savedCount = () => questions().filter((q) => answered(responseOf(attempt(), q.id))).length;
  const percent = () => questions().length ? Math.round(savedCount() / questions().length * 100) : 0;
  const backHref = () => props.returnNodeId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(props.returnNodeId)
    ? learningStudyPath(props.guideId, props.returnNodeId)
    : learningGuidePath(props.guideId);

  function loadDraft(row: AttemptResponse, index: number) {
    const question = row.questions.slice().sort((a, b) => a.position - b.position)[index];
    const answer = responseOf(row, question?.id ?? "");
    setDraft(answer);
    setNumeric(answer && "valueScaled" in answer ? String(answer.valueScaled / 100) : "");
    answerOperation = undefined;
  }

  async function bootstrap() {
    if (pending()) return;
    setPending("start");
    setError(undefined);
    controller?.abort();
    controller = new AbortController();
    try {
      const row = await api().startAttempt(props.guideId, props.assessmentId, controller.signal);
      if (!alive) return;
      setAttempt(row);
      setReview(false);
      setConfirmOpen(false);
      submitOperation = undefined;
      const first = row.questions.slice().sort((a, b) => a.position - b.position).findIndex((q) => !answered(responseOf(row, q.id)));
      setActiveIndex(Math.max(0, first));
      loadDraft(row, Math.max(0, first));
    } catch (cause: unknown) {
      if (alive) setError(cause instanceof Error ? cause.message : "Could not open assessment.");
    } finally {
      if (alive) setPending(undefined);
    }
  }

  onSettled(() => {
    void bootstrap();
    const guard = (event: BeforeUnloadEvent) => {
      if (finalized() || (!dirty() && !pending())) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  });
  onCleanup(() => { alive = false; controller?.abort(); });
  useBeforeLeave((event) => {
    if (finalized() || (!dirty() && !pending())) return;
    event.preventDefault();
    if (!pending() && window.confirm("Leave without saving the current answer?")) event.retry(true);
  });

  async function saveCurrent(): Promise<boolean> {
    if (pending() || finalized()) return false;
    if (!dirty()) return true;
    const row = attempt();
    const q = active();
    if (!row || !q) return false;
    let answer = draft();
    if (q.kind === "numerical") {
      const raw = numeric().trim();
      const scaled = Math.round(Number(raw) * 100);
      if (raw && (!/^[+-]?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw) || !Number.isSafeInteger(scaled))) {
        setError("Enter a valid number with at most two decimal places.");
        return false;
      }
      answer = raw ? { valueScaled: scaled } : null;
    }
    if (answer && "selectedOptionIds" in answer && answer.selectedOptionIds.length === 0) answer = null;
    const key = JSON.stringify([row.id, q.id, answer]);
    if (answerOperation?.key !== key) answerOperation = { key, id: crypto.randomUUID() };
    setPending("save");
    setError(undefined);
    try {
      const updated = await api().saveAnswer(props.guideId, props.assessmentId, row.id, { questionId: q.id, response: answer, operationId: answerOperation.id });
      if (!alive) return false;
      setAttempt(updated);
      loadDraft(updated, activeIndex());
      return true;
    } catch (cause: unknown) {
      if (alive) setError(cause instanceof Error ? cause.message : "Could not save answer. Your draft is retained.");
      return false;
    } finally {
      if (alive) setPending(undefined);
    }
  }

  async function go(index: number) {
    if (pending() || index < 0 || index >= questions().length) return;
    if (!(await saveCurrent()) || !alive) return;
    setActiveIndex(index);
    loadDraft(attempt()!, index);
    setMobileNavigator(false);
    queueMicrotask(() => questionHeading?.focus());
  }

  async function reviewSubmission() {
    if (await saveCurrent()) setConfirmOpen(true);
  }

  async function submit() {
    const row = attempt();
    if (!row || pending() || finalized() || dirty()) return;
    setPending("submit");
    setError(undefined);
    submitOperation ??= crypto.randomUUID();
    try {
      const updated = await api().submitAttempt(props.guideId, props.assessmentId, row.id, submitOperation);
      if (!alive) return;
      setAttempt(updated);
      setConfirmOpen(false);
    } catch (cause: unknown) {
      if (!alive) return;
      // A lost response does not prove submission failed. Recover the server result first.
      try {
        const latest = await api().getAttempt(props.guideId, props.assessmentId, row.id);
        if (!alive) return;
        if (latest.status === "finalized") {
          setAttempt(latest);
          setConfirmOpen(false);
          return;
        }
      } catch { /* Keep the original submit error and stable operation ID for retry. */ }
      if (alive) {
        setConfirmOpen(false);
        setError(cause instanceof Error ? cause.message : "Could not confirm submission. Retry to check the result.");
      }
    } finally {
      if (alive) setPending(undefined);
    }
  }

  function selected(id: string) {
    const answer = draft();
    return answer ? "selectedOptionIds" in answer ? answer.selectedOptionIds.includes(id) : "selectedOptionId" in answer && answer.selectedOptionId === id : false;
  }

  return (
    <div class="assessment-workspace">
      <LearningPageHeader eyebrow="Learning · Knowledge check" title={finalized() ? "Assessment results" : "Assessment"}
        backHref={backHref()} backLabel={props.returnNodeId ? "Return to step" : "Guide overview"} />
      <Show when={error()}>{(message) => <FormAlert variant="error">{message()}</FormAlert>}</Show>
      <Show when={!attempt() && pending() === "start"}><LoadingPlaceholder variant="block" /></Show>
      <Show when={!attempt() && !pending()}><Button variant="secondary" onClick={() => void bootstrap()}>Try again</Button></Show>
      <Show when={attempt()}>
        {(row) => (
          <>
            <Show when={finalized()} fallback={
              <div class="assessment-grid">
                <button ref={navigatorToggle} type="button" class="ui-button assessment-mobile-toggle justify-self-start"
                  data-variant="secondary" aria-controls="assessment-questions" aria-expanded={mobileNavigator() ? "true" : "false"}
                  onClick={() => setMobileNavigator(!mobileNavigator())}>Questions · {savedCount()}/{questions().length}</button>
                <aside id="assessment-questions" class="assessment-navigator" aria-label="Question navigator"
                  data-open={mobileNavigator() ? "true" : "false"} onKeyDown={(event) => {
                    if (event.key !== "Escape" || !navigatorToggle?.getClientRects().length) return;
                    event.stopPropagation();
                    setMobileNavigator(false);
                    navigatorToggle.focus();
                  }}>
                  <h2 class="font-semibold">Questions</h2>
                  <p class="mt-2 text-sm text-muted">{savedCount()} of {questions().length} answers saved</p>
                  <ProgressBar class="mt-3" value={percent()} label="Answered questions" />
                  <nav class="mt-5 grid grid-cols-5 gap-2" aria-label="Questions">
                    <For each={questions()}>{(q, index) => <button type="button" class="assessment-number" data-answered={answered(responseOf(attempt(), q.id)) ? "true" : "false"} aria-current={index() === activeIndex() ? "step" : undefined} aria-label={`Question ${index() + 1}, ${answered(responseOf(attempt(), q.id)) ? "answered" : "unanswered"}`} disabled={Boolean(pending())} onClick={() => void go(index())}>{index() + 1}</button>}</For>
                  </nav>
                  <p class="mt-4 text-xs text-muted">Answered questions are marked with a check. Changing questions saves your current answer.</p>
                </aside>
                <div class="min-w-0 space-y-5">
                  <Show when={active()} fallback={<p class="text-muted">No questions are available.</p>}>
                    {(question) => (
                      <section class="assessment-question" aria-label="Current question">
                        <div class="flex flex-wrap justify-between gap-2 text-xs font-medium text-muted"><span>Question {activeIndex() + 1} of {questions().length}</span><span>{question().points} point{question().points === 1 ? "" : "s"}</span></div>
                        <h2 ref={questionHeading} tabindex="-1" class="mt-4 whitespace-pre-wrap wrap-anywhere text-2xl font-semibold leading-snug tracking-tight">{questionStem(question())}</h2>
                        <p class="mt-2 text-sm text-muted">{kindLabels[question().kind]}</p>
                        <fieldset class="mt-6 min-w-0 space-y-3 border-0 p-0" disabled={Boolean(pending())}>
                          <legend class="sr-only">Answer</legend>
                          <Show when={question().kind === "single_choice" || question().kind === "multiple_choice"}>
                            <For each={options(question())}>{(option) => <label class="assessment-option" data-selected={selected(option.id) ? "true" : "false"}>
                              <input type={question().kind === "multiple_choice" ? "checkbox" : "radio"} name={question().id} checked={selected(option.id)} onChange={() => {
                                if (question().kind === "multiple_choice") {
                                  const value = draft();
                                  const prev = value && "selectedOptionIds" in value ? value.selectedOptionIds : [];
                                  setDraft({ selectedOptionIds: prev.includes(option.id) ? prev.filter((id) => id !== option.id) : [...prev, option.id] });
                                } else setDraft({ selectedOptionId: option.id });
                              }} /><span class="min-w-0 flex-1 break-words">{option.label}</span>
                            </label>}</For>
                          </Show>
                          <Show when={question().kind === "true_false"}>
                            <For each={[true, false]}>{(value) => <label class="assessment-option" data-selected={JSON.stringify(draft()) === JSON.stringify({ value }) ? "true" : "false"}><input type="radio" name={question().id} checked={JSON.stringify(draft()) === JSON.stringify({ value })} onChange={() => setDraft({ value })} />{value ? "True" : "False"}</label>}</For>
                          </Show>
                          <Show when={question().kind === "numerical"}>
                            <label class="block space-y-2"><span class="text-sm font-medium">Your answer {typeof question().prompt.unit === "string" ? `(${question().prompt.unit})` : ""}</span><input type="text" inputmode="decimal" class="ui-field max-w-xs" value={numeric()} onInput={(event) => setNumeric(event.currentTarget.value)} /></label>
                            <p class="text-xs text-muted">Use a decimal with up to two decimal places.</p>
                          </Show>
                        </fieldset>
                        <div class="mt-6 flex flex-wrap items-center gap-3 border-t border-line pt-4">
                          <span class="mr-auto text-xs text-muted" role="status">{pending() === "save" ? "Saving answer…" : dirty() ? "Unsaved answer" : answered(saved()) ? "Answer saved" : "Unanswered"}</span>
                          <Button variant="ghost" disabled={Boolean(pending())} onClick={() => { setDraft(null); setNumeric(""); }}>Clear answer</Button>
                          <Button variant="secondary" disabled={Boolean(pending()) || !dirty()} onClick={() => void saveCurrent()}>Save answer</Button>
                        </div>
                      </section>
                    )}
                  </Show>
                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <Button variant="secondary" disabled={Boolean(pending()) || activeIndex() === 0} onClick={() => void go(activeIndex() - 1)}>← Previous</Button>
                    <Show when={activeIndex() < questions().length - 1} fallback={<Button disabled={Boolean(pending()) || questions().length === 0} onClick={() => void reviewSubmission()}>Review submission</Button>}><Button disabled={Boolean(pending())} onClick={() => void go(activeIndex() + 1)}>Save &amp; next →</Button></Show>
                  </div>
                  <Show when={activeIndex() < questions().length - 1}><Button variant="ghost" disabled={Boolean(pending())} onClick={() => void reviewSubmission()}>Review submission</Button></Show>
                </div>
              </div>
            }>
              <section class="assessment-results">
                <p class="text-xs font-semibold uppercase tracking-widest text-muted">Latest attempt</p>
                <h2 class="mt-3 text-5xl font-semibold tracking-tight tabular-nums">{row().scoreBasisPoints !== null ? `${row().scoreBasisPoints! / 100}%` : "Score unavailable"}</h2>
                <p class={["mt-3 text-lg font-semibold", row().passed === true ? "text-success" : "text-ink"]}>{row().passed === true ? "Passed" : row().passed === false ? "Not passed" : "Result unavailable"}</p>
                <div class="mt-5 grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
                  <div><p class="text-xs text-muted">Points earned</p><p class="mt-1 text-xl font-semibold">{row().earnedPoints ?? "—"} / {row().possiblePoints ?? "—"}</p></div>
                  <div><p class="text-xs text-muted">Passing threshold</p><p class="mt-1 text-xl font-semibold">{row().passingBasisPoints / 100}%</p></div>
                  <div><p class="text-xs text-muted">Answers submitted</p><p class="mt-1 text-xl font-semibold">{savedCount()} / {questions().length}</p></div>
                </div>
                <div class="mt-6 flex flex-wrap gap-2"><a class="ui-button" data-variant="primary" href={backHref()}>Return to learning</a><Button variant="secondary" disabled={Boolean(pending())} onClick={() => void bootstrap()}>Retake assessment</Button><Button variant="ghost" onClick={() => setReview(!review())}>{review() ? "Hide answers" : "Review your answers"}</Button></div>
              </section>
              <Show when={review()}>
                <section class="space-y-3"><h2 class="text-xl font-semibold">Submitted answers</h2><p class="text-sm text-muted">The assessment response does not include question-level grading or explanations.</p><For each={questions()}>{(question, index) => <article class="study-activity"><p class="text-xs text-muted">Question {index() + 1} · {question.points} points possible</p><h3 class="mt-2 whitespace-pre-wrap break-words font-medium">{String(question.prompt.stem ?? "Question")}</h3><p class="mt-3 text-sm text-muted">Your answer</p><p class="break-words">{answerText(question, responseOf(attempt(), question.id))}</p></article>}</For></section>
              </Show>
            </Show>
          </>
        )}
      </Show>
      <ConfirmDialog open={confirmOpen()} title="Submit assessment?" description={`${savedCount()} of ${questions().length} questions answered. ${questions().length - savedCount()} unanswered questions will score zero. Your submitted answers cannot be changed.`} confirmLabel="Submit assessment" cancelLabel="Keep reviewing" pending={pending() === "submit"} pendingLabel="Submitting…" onCancel={() => setConfirmOpen(false)} onConfirm={() => void submit()} />
    </div>
  );
}
