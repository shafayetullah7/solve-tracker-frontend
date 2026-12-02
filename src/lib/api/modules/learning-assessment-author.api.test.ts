import { describe, expect, test, vi } from 'vitest';
import { createLearningAssessmentAuthorApi } from './learning-assessment-author.api';
import type { ApiClient } from '../client';

const guideId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const assessmentId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const draftRevisionId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const note = {
  id: assessmentId, guideId, title: 'Rust embedded',
  activeRevisionId: null, draftRevisionId,
  draftFingerprint: 'a'.repeat(64), archivedAt: null,
  createdAt: '2026-11-30T00:00:00.000Z', updatedAt: '2026-11-30T00:00:00.000Z',
  draftQuestions: [],
};

describe('assessment author API', () => {
  test('saves an exact draft revision and publishes with the same fingerprint', async () => {
    const request = vi.fn(async () => note);
    const api = createLearningAssessmentAuthorApi({ request } as unknown as ApiClient);
    expect(await api.get(guideId, assessmentId)).toEqual(note);
    await api.replaceQuestions(guideId, assessmentId, note.draftFingerprint, [
      { kind: 'true_false', prompt: { stem: 'Rust is memory safe.' },
        gradingConfig: { correctValue: true }, points: 1 },
    ], 'dddddddd-dddd-4ddd-8ddd-dddddddddddd');
    await api.publish(guideId, assessmentId, 7000, 'after_submit', note.draftFingerprint,
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee');
    expect(request).toHaveBeenNthCalledWith(2, {
      path: `/learning/guides/${guideId}/assessments/${assessmentId}/draft/questions`,
      method: 'PUT',
      body: {
        operationId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        expectedFingerprint: note.draftFingerprint,
        questions: [{ kind: 'true_false', prompt: { stem: 'Rust is memory safe.' },
          gradingConfig: { correctValue: true }, points: 1 }],
      },
      recoverAuth: true,
    });
    expect(request).toHaveBeenNthCalledWith(3, {
      path: `/learning/guides/${guideId}/assessments/${assessmentId}/revisions`,
      method: 'POST',
      body: {
        passingBasisPoints: 7000, feedbackPolicy: 'after_submit',
        expectedFingerprint: note.draftFingerprint,
        operationId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      },
      recoverAuth: true,
    });
  });

  test('rejects malformed grading, duplicate IDs and incomplete question structures', async () => {
    const validQuestion = {
      id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd', position: 0,
      kind: 'single_choice', points: 2,
      prompt: { stem: 'Select the correct answer', options: [
        { id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', label: 'Correct' },
        { id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', label: 'Incorrect' },
      ] },
      gradingConfig: { correctOptionId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' },
    };
    for (const draftQuestions of [
      [{ ...validQuestion, gradingConfig: { correctOptionId: 'missing' } }],
      [{ ...validQuestion, prompt: { stem: 'Question', options: [] } }],
      [{ ...validQuestion, kind: 'numerical', gradingConfig: { correctValueScaled: 0, toleranceScaled: -1 } }],
      [{ ...validQuestion, kind: 'true_false', gradingConfig: { correctValue: 'yes' } }],
      [validQuestion, { ...validQuestion, position: 1 }],
      [validQuestion, { ...validQuestion, id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' }],
    ]) {
      const request = vi.fn(async () => ({ ...note, draftQuestions }));
      const api = createLearningAssessmentAuthorApi({ request } as unknown as ApiClient);
      await expect(api.get(guideId, assessmentId)).rejects.toThrow('Invalid author assessment');
    }
  });

  test('rejects malformed assessment list entries', async () => {
    const request = vi.fn(async () => ({ items: [
      { id: assessmentId, title: 'Rust', activeRevisionId: 'not-a-uuid', questionCount: 2 },
    ] }));
    const api = createLearningAssessmentAuthorApi({ request } as unknown as ApiClient);
    await expect(api.list(guideId)).rejects.toThrow('Invalid assessment list');
  });

  test('rejects invalid author mutations locally without sending a request', async () => {
    const request = vi.fn(async () => note);
    const api = createLearningAssessmentAuthorApi({ request } as unknown as ApiClient);
    const operationId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    const valid = { kind: 'single_choice' as const, points: 1,
      prompt: { stem: 'Select one', options: [
        { id: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', label: 'A' },
        { id: 'ffffffff-ffff-4fff-8fff-ffffffffffff', label: 'B' },
      ] },
      gradingConfig: { correctOptionId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee' },
    };

    await expect(api.create(guideId, '  ', operationId))
      .rejects.toThrow('Invalid assessment title');
    await expect(api.rename(guideId, assessmentId, 'Rename', 'bad-operation'))
      .rejects.toThrow('Invalid assessment operation identifier');
    await expect(api.replaceQuestions(guideId, assessmentId, note.draftFingerprint,
      [{ ...valid, gradingConfig: { correctOptionId: 'missing' } }], operationId))
      .rejects.toThrow('Invalid assessment draft replacement');
    await expect(api.replaceQuestions(guideId, assessmentId, note.draftFingerprint,
      [{ ...valid, prompt: { ...valid.prompt, options: [
        valid.prompt.options[0], valid.prompt.options[0],
      ] } }], operationId))
      .rejects.toThrow('Invalid assessment draft replacement');
    await expect(api.replaceQuestions(guideId, assessmentId, note.draftFingerprint,
      [{ kind: 'numerical', points: 1, prompt: { stem: 'Calculate', unit: 'm'.repeat(65) },
        gradingConfig: { correctValueScaled: 0, toleranceScaled: 0 } }], operationId))
      .rejects.toThrow('Invalid assessment draft replacement');
    await expect(api.replaceQuestions(guideId, assessmentId, note.draftFingerprint,
      [valid], 'invalid-operation'))
      .rejects.toThrow('Invalid assessment operation identifier');

    await expect(api.publish(guideId, assessmentId, 10001, 'after_submit',
      note.draftFingerprint, operationId))
      .rejects.toThrow('Invalid assessment publication');
    await expect(api.publish(guideId, assessmentId, NaN, 'after_submit',
      note.draftFingerprint, operationId))
      .rejects.toThrow('Invalid assessment publication');
    await expect(api.publish(guideId, assessmentId, 7000, 'never',
      'invalid-fingerprint', operationId))
      .rejects.toThrow('Invalid assessment publication');
    await expect(api.publish(guideId, assessmentId, 7000, 'invalid' as 'never',
      note.draftFingerprint, operationId))
      .rejects.toThrow('Invalid assessment publication');
    expect(request).not.toHaveBeenCalled();
  });

  test('accepts valid empty draft replacement and boundary publication values', async () => {
    const request = vi.fn(async () => note);
    const api = createLearningAssessmentAuthorApi({ request } as unknown as ApiClient);
    const operationId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
    await api.replaceQuestions(guideId, assessmentId, note.draftFingerprint, [], operationId);
    await api.publish(guideId, assessmentId, 0, 'never', note.draftFingerprint, operationId);
    await api.publish(guideId, assessmentId, 10000, 'after_submit', note.draftFingerprint, operationId);
    expect(request).toHaveBeenCalledTimes(3);
  });

  test('rejects invalid revisions and malformed owner assessment payloads', async () => {
    const request = vi.fn(async () => ({ ...note, draftFingerprint: 'invalid' }));
    const api = createLearningAssessmentAuthorApi({ request } as unknown as ApiClient);
    await expect(api.get(guideId, assessmentId)).rejects.toThrow('Invalid author assessment');
    await expect(api.replaceQuestions(guideId, assessmentId, 'invalid', [], crypto.randomUUID()))
      .rejects.toThrow('Invalid assessment draft replacement');
    await expect(api.get(guideId, 'invalid')).rejects.toThrow('Invalid assessment identifier');
  });
});
