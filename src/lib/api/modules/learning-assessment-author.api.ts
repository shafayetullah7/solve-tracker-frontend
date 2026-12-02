import type { ApiClient } from '../client';
import { ApiError } from '../errors';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const fingerprint = /^[0-9a-f]{64}$/;
export type QuestionInput =
  | { kind: 'true_false'; prompt: { stem: string }; gradingConfig: { correctValue: boolean }; points: number }
  | { kind: 'numerical'; prompt: { stem: string; unit?: string }; gradingConfig: { correctValueScaled: number; toleranceScaled: number }; points: number }
  | { kind: 'single_choice'; prompt: { stem: string; options: { id: string; label: string }[] }; gradingConfig: { correctOptionId: string }; points: number }
  | { kind: 'multiple_choice'; prompt: { stem: string; options: { id: string; label: string }[] }; gradingConfig: { correctOptionIds: string[] }; points: number };
export type DraftQuestion = {
  id: string; position: number; kind: QuestionInput['kind'];
  prompt: Record<string, unknown>; gradingConfig: Record<string, unknown>; points: number;
};
export type AuthorAssessment = {
  id: string; guideId: string; title: string; activeRevisionId: string | null;
  draftRevisionId: string; draftFingerprint: string;
  archivedAt: string | null; createdAt: string; updatedAt: string;
  draftQuestions: DraftQuestion[];
};
export type ListedAssessment = { id: string; title: string; activeRevisionId: string | null; questionCount: number };

function base(guideId: string, assessmentId?: string) {
  if (!uuid.test(guideId) || (assessmentId !== undefined && !uuid.test(assessmentId)))
    throw new ApiError('contract', 'Invalid assessment identifier.');
  return `/learning/guides/${guideId}/assessments` + (assessmentId ? `/${assessmentId}` : '');
}
function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isDraftQuestion(value: unknown): value is DraftQuestion {
  if (!isRecord(value) || typeof value.id !== 'string' || !uuid.test(value.id) ||
    !Number.isInteger(value.position) || (value.position as number) < 0 ||
    !Number.isInteger(value.points) || (value.points as number) < 1 || (value.points as number) > 100 ||
    !isRecord(value.prompt) || typeof value.prompt.stem !== 'string' ||
    !value.prompt.stem.trim() || value.prompt.stem.length > 4000 ||
    !isRecord(value.gradingConfig)) return false;

  if (value.kind === 'true_false') {
    return typeof value.gradingConfig.correctValue === 'boolean';
  }
  if (value.kind === 'numerical') {
    return (value.prompt.unit === undefined || (typeof value.prompt.unit === 'string' && value.prompt.unit.length <= 64)) &&
      Number.isSafeInteger(value.gradingConfig.correctValueScaled) &&
      Number.isSafeInteger(value.gradingConfig.toleranceScaled) &&
      (value.gradingConfig.toleranceScaled as number) >= 0;
  }
  if (value.kind !== 'single_choice' && value.kind !== 'multiple_choice') return false;
  const options = value.prompt.options;
  if (!Array.isArray(options) || options.length < 2 || options.length > 20 ||
      !options.every(option => isRecord(option) && typeof option.id === 'string' &&
        uuid.test(option.id) && typeof option.label === 'string' &&
        option.label.trim().length > 0 && option.label.length <= 500)) return false;
  const optionIds = options.map(option => option.id as string);
  if (new Set(optionIds).size !== optionIds.length) return false;
  if (value.kind === 'single_choice') {
    return typeof value.gradingConfig.correctOptionId === 'string' &&
      optionIds.includes(value.gradingConfig.correctOptionId);
  }
  const correct = value.gradingConfig.correctOptionIds;
  return Array.isArray(correct) && correct.length > 0 &&
    correct.every(id => typeof id === 'string' && optionIds.includes(id)) &&
    new Set(correct).size === correct.length;
}

function isListedAssessment(value: unknown): value is ListedAssessment {
  return isRecord(value) && typeof value.id === 'string' && uuid.test(value.id) &&
    typeof value.title === 'string' && value.title.trim().length > 0 && value.title.length <= 200 &&
    (value.activeRevisionId === null || (typeof value.activeRevisionId === 'string' && uuid.test(value.activeRevisionId))) &&
    Number.isInteger(value.questionCount) && (value.questionCount as number) >= 0 && (value.questionCount as number) <= 100;
}

function requireOperationId(operationId: string): void {
  if (!uuid.test(operationId))
    throw new ApiError('contract', 'Invalid assessment operation identifier.');
}

function requireTitle(title: string): void {
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 200)
    throw new ApiError('contract', 'Invalid assessment title.');
}

// Reuse the response's question-shape validation for authored inputs, which
// have no server-assigned question ID or position yet.
function isQuestionInput(value: unknown, position: number): boolean {
  return isRecord(value) && isDraftQuestion({
    ...value,
    id: '00000000-0000-4000-8000-000000000001',
    position,
  });
}

function decode(value: unknown): AuthorAssessment {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new ApiError('contract', 'Invalid author assessment.');
  const data = value as Record<string, unknown>;
  if (typeof data.id !== 'string' || !uuid.test(data.id) ||
      typeof data.guideId !== 'string' || !uuid.test(data.guideId) ||
      typeof data.title !== 'string' || !data.title.trim() || data.title.length > 200 ||
      !(data.activeRevisionId === null || (typeof data.activeRevisionId === 'string' && uuid.test(data.activeRevisionId))) ||
      typeof data.draftRevisionId !== 'string' || !uuid.test(data.draftRevisionId) ||
      typeof data.draftFingerprint !== 'string' || !fingerprint.test(data.draftFingerprint) ||
      !Array.isArray(data.draftQuestions) || data.draftQuestions.length > 100 ||
      !data.draftQuestions.every(isDraftQuestion) ||
      new Set(data.draftQuestions.map((q: DraftQuestion) => q.id)).size !== data.draftQuestions.length ||
      new Set(data.draftQuestions.map((q: DraftQuestion) => q.position)).size !== data.draftQuestions.length)
    throw new ApiError('contract', 'Invalid author assessment.');
  return data as AuthorAssessment;
}

export function createLearningAssessmentAuthorApi(client: ApiClient) {
  return {
    async list(guideId: string, signal?: AbortSignal): Promise<ListedAssessment[]> {
      const data = await client.request({ path: base(guideId), signal, recoverAuth: true });
      if (!data || typeof data !== 'object' || Array.isArray(data) ||
        !Array.isArray((data as { items?: unknown }).items) ||
        !(data as { items: unknown[] }).items.every(isListedAssessment))
        throw new ApiError('contract', 'Invalid assessment list.');
      return (data as { items: ListedAssessment[] }).items;
    },
    async create(guideId: string, title: string, operationId: string) {
      base(guideId);
      requireTitle(title);
      requireOperationId(operationId);
      return decode(await client.request({
        path: base(guideId), method: 'POST', body: { title, operationId }, recoverAuth: true,
      }));
    },
    async get(guideId: string, assessmentId: string, signal?: AbortSignal) {
      return decode(await client.request({
        path: base(guideId, assessmentId) + '/draft', signal, recoverAuth: true,
      }));
    },
    async rename(guideId: string, assessmentId: string, title: string, operationId: string) {
      base(guideId, assessmentId);
      requireTitle(title);
      requireOperationId(operationId);
      return decode(await client.request({
        path: base(guideId, assessmentId), method: 'PATCH',
        body: { title, operationId }, recoverAuth: true,
      }));
    },
    async replaceQuestions(guideId: string, assessmentId: string,
      expectedFingerprint: string, questions: QuestionInput[], operationId: string) {
      base(guideId, assessmentId);
      requireOperationId(operationId);
      if (!fingerprint.test(expectedFingerprint) || !Array.isArray(questions) ||
          questions.length > 100 || !questions.every(isQuestionInput))
        throw new ApiError('contract', 'Invalid assessment draft replacement.');
      return decode(await client.request({
        path: base(guideId, assessmentId) + '/draft/questions', method: 'PUT',
        body: { operationId, expectedFingerprint, questions }, recoverAuth: true,
      }));
    },
    async publish(guideId: string, assessmentId: string, passingBasisPoints: number, feedbackPolicy: 'never' | 'after_submit', expectedFingerprint: string, operationId: string) {
      base(guideId, assessmentId);
      requireOperationId(operationId);
      if (!Number.isInteger(passingBasisPoints) || passingBasisPoints < 0 ||
          passingBasisPoints > 10000 ||
          (feedbackPolicy !== 'never' && feedbackPolicy !== 'after_submit') ||
          !fingerprint.test(expectedFingerprint))
        throw new ApiError('contract', 'Invalid assessment publication.');
      return decode(await client.request({
        path: base(guideId, assessmentId) + '/revisions', method: 'POST',
        body: { passingBasisPoints, feedbackPolicy, expectedFingerprint, operationId }, recoverAuth: true,
      }));
    },
  };
}
