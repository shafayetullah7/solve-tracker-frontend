import { cleanup, fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { AssessmentAuthorWorkspace } from './AssessmentAuthorWorkspace';
import type { ApiClient } from '../../../lib/api/client';

vi.mock('@solidjs/router', () => ({ useBeforeLeave: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const guideId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const assessmentId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const firstId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const secondId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function assessment(stems = ['First question', 'Second question']) {
  return {
    id: assessmentId,
    guideId,
    title: 'Assessment',
    activeRevisionId: null,
    draftRevisionId: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
    draftFingerprint: 'a'.repeat(64),
    archivedAt: null,
    createdAt: '2026-11-30T00:00:00.000Z',
    updatedAt: '2026-11-30T00:00:00.000Z',
    draftQuestions: stems.map((stem, position) => ({
      id: position === 0 ? firstId : secondId,
      position,
      kind: 'true_false',
      prompt: { stem },
      gradingConfig: { correctValue: true },
      points: 1,
    })),
  };
}

describe('AssessmentAuthorWorkspace draft safety', () => {
  test('locks question inputs during a pending save and unlocks them after acknowledgment', async () => {
    let completeSave!: (value: ReturnType<typeof assessment>) => void;
    const pendingSave = new Promise<ReturnType<typeof assessment>>(resolve => { completeSave = resolve; });
    const request = vi.fn((options: { method?: string }) =>
      options.method === 'PUT' ? pendingSave : Promise.resolve(assessment()));
    const client = { request } as unknown as ApiClient;
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={client} />);
    const prompt = await screen.findByLabelText('Question prompt') as HTMLTextAreaElement;
    fireEvent.input(prompt, { target: { value: 'Updated first question' } });
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft questions' }));
    await waitFor(() => expect(request).toHaveBeenCalledWith(
      expect.objectContaining({ method: 'PUT' }),
    ));
    expect(prompt).toBeDisabled();
    expect(screen.getByLabelText('Points')).toBeDisabled();
    expect(screen.getByLabelText('Passing score (%)')).toBeDisabled();
    expect(screen.getByLabelText('Feedback')).toBeDisabled();

    completeSave(assessment(['Updated first question', 'Second question']));
    await waitFor(() => expect(screen.getByText('Draft questions saved.')).toBeInTheDocument());
    expect(screen.getByLabelText('Question prompt')).not.toBeDisabled();
    expect(screen.getByLabelText('Question prompt')).toHaveValue('Updated first question');
  });

  test('removing a selected question selects its successor without losing other drafts', async () => {
    const request = vi.fn(async () => assessment());
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={{ request } as unknown as ApiClient} />);
    await screen.findByText('First question');
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await flush();
    expect(screen.getByLabelText('Question prompt')).toHaveValue('Second question');
    expect(screen.getByText('Questions (1)')).toBeInTheDocument();
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
  });
});
