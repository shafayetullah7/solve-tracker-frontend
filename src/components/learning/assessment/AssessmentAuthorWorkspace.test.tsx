import { cleanup, fireEvent, render, screen, waitFor } from '@solidjs/testing-library';
import { flush } from 'solid-js';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { AssessmentAuthorWorkspace } from './AssessmentAuthorWorkspace';
import type { ApiClient } from '../../../lib/api/client';
import { assessmentRecoveryKey } from '../../../lib/learning/assessment-draft-recovery';

vi.mock('@solidjs/router', () => ({ useBeforeLeave: vi.fn() }));
vi.mock('../../../lib/auth/context', () => ({
  useAuth: () => ({ user: () => ({ id: 'owner-a' }) }),
}));
afterEach(() => {
  cleanup();
  sessionStorage.clear();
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
  test('offers explicit recovery after remount without silently overwriting server questions', async () => {
    const request = vi.fn(async () => assessment());
    const client = { request } as unknown as ApiClient;
    const first = render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={client} />);
    const prompt = await screen.findByLabelText('Question prompt');
    fireEvent.input(prompt, { target: { value: 'Unsaved in browser' } });
    await waitFor(() => expect(sessionStorage.getItem(
      assessmentRecoveryKey('owner-a', guideId, assessmentId),
    )).toContain('Unsaved in browser'));
    first.unmount();
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={client} />);
    await screen.findByText('Unsaved questions were found in this browser tab.');
    expect(screen.getByLabelText('Question prompt')).toHaveValue('First question');
    fireEvent.click(screen.getByRole('button', { name: 'Restore unsaved questions' }));
    await waitFor(() => expect(screen.getByLabelText('Question prompt')).toHaveValue('Unsaved in browser'));
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft questions' })).toBeEnabled();
  });

  test('does not restore a stale browser draft after the server fingerprint changes', async () => {
    const key = assessmentRecoveryKey('owner-a', guideId, assessmentId);
    sessionStorage.setItem(key, JSON.stringify({
      fingerprint: 'a'.repeat(64),
      savedAt: Date.now(),
      questions: assessment(['Old unsaved question']).draftQuestions.map(q => ({
        kind: q.kind, prompt: q.prompt, gradingConfig: q.gradingConfig, points: q.points,
      })),
    }));
    const request = vi.fn(async () => ({
      ...assessment(),
      draftFingerprint: 'b'.repeat(64),
    }));
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={{ request } as unknown as ApiClient} />);
    await screen.findByText(/server draft has changed/);
    expect(screen.getByRole('button', { name: 'Restore unsaved questions' })).toBeDisabled();
    expect(screen.getByLabelText('Question prompt')).toHaveValue('First question');
    expect(sessionStorage.getItem(key)).toContain('Old unsaved question');
    fireEvent.click(screen.getByRole('button', { name: 'Discard browser copy' }));
    expect(sessionStorage.getItem(key)).toBeNull();
  });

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

  test('failed reload keeps local question edits visible and allows another retry', async () => {
    let reads = 0;
    const request = vi.fn((options: { method?: string }) => {
      if (options.method) return Promise.resolve(assessment());
      reads += 1;
      return reads === 2 ? Promise.reject(new Error('Connection lost'))
        : Promise.resolve(assessment());
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={{ request } as unknown as ApiClient} />);
    const prompt = await screen.findByLabelText('Question prompt') as HTMLTextAreaElement;
    fireEvent.input(prompt, { target: { value: 'My unsaved revision' } });
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Reload draft' }));
    await waitFor(() => expect(screen.getByText('Connection lost')).toBeInTheDocument());
    expect(screen.getByLabelText('Question prompt')).toHaveValue('My unsaved revision');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft questions' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Reload draft' }));
    await waitFor(() => expect(reads).toBe(3));
    await waitFor(() => expect(screen.getByLabelText('Question prompt')).toHaveValue('First question'));
    expect(screen.queryByText('Connection lost')).not.toBeInTheDocument();
  });

  test('a concurrent-edit conflict leaves unsaved questions intact for manual recovery', async () => {
    const request = vi.fn((options: { method?: string }) => options.method === 'PUT'
      ? Promise.reject(new Error('Draft changed in another session'))
      : Promise.resolve(assessment()));
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={{ request } as unknown as ApiClient} />);
    const prompt = await screen.findByLabelText('Question prompt') as HTMLTextAreaElement;
    fireEvent.input(prompt, { target: { value: 'Keep these local changes' } });
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft questions' }));
    await waitFor(() => expect(screen.getByText('Draft changed in another session')).toBeInTheDocument());
    expect(screen.getByLabelText('Question prompt')).toHaveValue('Keep these local changes');
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save draft questions' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Publish assessment' })).toBeDisabled();
  });

  test('retries an uncertain publication with the same operation ID', async () => {
    let publishCalls = 0;
    const request = vi.fn((options: { method?: string; path?: string; body?: Record<string, unknown> }) => {
      if (options.method === 'POST' && options.path?.endsWith('/revisions')) {
        publishCalls++;
        return publishCalls === 1 ? Promise.reject(new Error('Connection interrupted'))
          : Promise.resolve({ ...assessment(), activeRevisionId: firstId });
      }
      return Promise.resolve(assessment());
    });
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={{ request } as unknown as ApiClient} />);
    await screen.findByLabelText('Question prompt');
    fireEvent.click(screen.getByRole('button', { name: 'Publish assessment' }));
    await waitFor(() => expect(screen.getByText('Connection interrupted')).toBeInTheDocument());
    expect(screen.getByLabelText('Passing score (%)')).toBeDisabled();
    expect(screen.getByLabelText('Feedback')).toBeDisabled();
    expect(screen.getByText(/Publication status could not be confirmed/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Publish assessment' }));
    await waitFor(() => expect(screen.getByText('Published. Learners can now start a new attempt.')).toBeInTheDocument());
    const publishes = request.mock.calls
      .map(([options]) => options)
      .filter(options => options.method === 'POST' && options.path?.endsWith('/revisions'));
    expect(publishes).toHaveLength(2);
    expect(publishes[0].body?.operationId).toBe(publishes[1].body?.operationId);
    expect(publishes[0].body?.expectedFingerprint).toBe('a'.repeat(64));
    expect(publishes[1].body?.passingBasisPoints).toBe(7000);
    expect(screen.getByLabelText('Passing score (%)')).not.toBeDisabled();
    expect(screen.queryByText(/Publication status could not be confirmed/)).not.toBeInTheDocument();
  });

  test('retries an uncertain draft save with the same operation ID and preserves edits', async () => {
    let saves = 0;
    const request = vi.fn((options: { method?: string; body?: Record<string, unknown> }) => {
      if (options.method === 'PUT') {
        saves++;
        return saves === 1 ? Promise.reject(new Error('Connection interrupted'))
          : Promise.resolve(assessment(['New draft', 'Second question']));
      }
      return Promise.resolve(assessment());
    });
    render(() => <AssessmentAuthorWorkspace guideId={guideId}
      assessmentId={assessmentId} client={{ request } as unknown as ApiClient} />);
    const prompt = await screen.findByLabelText('Question prompt');
    fireEvent.input(prompt, { target: { value: 'New draft' } });
    await flush();
    fireEvent.click(screen.getByRole('button', { name: 'Save draft questions' }));
    await waitFor(() => expect(screen.getByText('Connection interrupted')).toBeInTheDocument());
    expect(screen.getByLabelText('Question prompt')).toHaveValue('New draft');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft questions' }));
    await waitFor(() => expect(screen.getByText('Draft questions saved.')).toBeInTheDocument());
    const writes = request.mock.calls.map(([options]) => options).filter(options => options.method === 'PUT');
    expect(writes).toHaveLength(2);
    expect(writes[0].body?.operationId).toBe(writes[1].body?.operationId);
    expect(screen.getByLabelText('Question prompt')).toHaveValue('New draft');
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
