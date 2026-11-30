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
function decode(value: unknown): AuthorAssessment {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new ApiError('contract', 'Invalid author assessment.');
  const data = value as Record<string, unknown>;
  if (typeof data.id !== 'string' || !uuid.test(data.id) ||
      typeof data.guideId !== 'string' || !uuid.test(data.guideId) ||
      typeof data.title !== 'string' ||
      !(data.activeRevisionId === null || typeof data.activeRevisionId === 'string') ||
      typeof data.draftRevisionId !== 'string' || !uuid.test(data.draftRevisionId) ||
      typeof data.draftFingerprint !== 'string' || !fingerprint.test(data.draftFingerprint) ||
      !Array.isArray(data.draftQuestions) || data.draftQuestions.length > 100 ||
      !data.draftQuestions.every(q => q && typeof q.id === 'string' &&
        typeof q.kind === 'string' && typeof q.position === 'number' &&
        q.prompt && typeof q.prompt === 'object' && q.gradingConfig &&
        typeof q.gradingConfig === 'object' && typeof q.points === 'number'))
    throw new ApiError('contract', 'Invalid author assessment.');
  return data as AuthorAssessment;
}

export function createLearningAssessmentAuthorApi(client: ApiClient) {
  return {
    async list(guideId: string, signal?: AbortSignal): Promise<ListedAssessment[]> {
      const data = await client.request({ path: base(guideId), signal, recoverAuth: true });
      if (!data || typeof data !== 'object' || Array.isArray(data) ||
        !Array.isArray((data as { items?: unknown }).items))
        throw new ApiError('contract', 'Invalid assessment list.');
      return (data as { items: ListedAssessment[] }).items;
    },
    async create(guideId: string, title: string, operationId: string) {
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
      return decode(await client.request({
        path: base(guideId, assessmentId), method: 'PATCH',
        body: { title, operationId }, recoverAuth: true,
      }));
    },
    async replaceQuestions(guideId: string, assessmentId: string,
      expectedFingerprint: string, questions: QuestionInput[], operationId: string) {
      if (!fingerprint.test(expectedFingerprint) || questions.length > 100)
        throw new ApiError('contract', 'Invalid assessment draft replacement.');
      return decode(await client.request({
        path: base(guideId, assessmentId) + '/draft/questions', method: 'PUT',
        body: { operationId, expectedFingerprint, questions }, recoverAuth: true,
      }));
    },
    async publish(guideId: string, assessmentId: string, passingBasisPoints: number, feedbackPolicy: 'never' | 'after_submit', expectedFingerprint: string, operationId: string) {
      return decode(await client.request({
        path: base(guideId, assessmentId) + '/revisions', method: 'POST',
        body: { passingBasisPoints, feedbackPolicy, expectedFingerprint, operationId }, recoverAuth: true,
      }));
    },
  };
}
