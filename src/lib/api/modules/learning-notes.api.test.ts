import { describe, expect, it, vi } from 'vitest';
import { createLearningNotesApi } from './learning-notes.api';

const guideId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const nodeId = '11111111-1111-4111-8111-111111111111';
const note = { nodeId, body: 'Research notes', revision: '1', updatedAt: '2026-11-30T00:00:00.000Z' };

describe('private node notes API', () => {
  it('uses owner-checked guide/node routes and optimistic revision writes', async () => {
    const request = vi.fn(async () => note);
    const api = createLearningNotesApi({ request });
    expect(await api.get(guideId, nodeId)).toEqual(note);
    await api.save(guideId, nodeId, '0', note.body);
    expect(request).toHaveBeenNthCalledWith(1, {
      path: `/learning/guides/${guideId}/nodes/${nodeId}/notes`,
      signal: undefined,
      recoverAuth: true,
    });
    expect(request).toHaveBeenNthCalledWith(2, {
      path: `/learning/guides/${guideId}/nodes/${nodeId}/notes`,
      method: 'PUT',
      body: { expectedRevision: '0', body: note.body },
      recoverAuth: true,
    });
  });

  it('rejects invalid identifiers, oversized notes and malformed responses before treating them as saved', async () => {
    const request = vi.fn(async () => ({ ...note, revision: -1 }));
    const api = createLearningNotesApi({ request });
    await expect(api.get(guideId, nodeId)).rejects.toThrow('Invalid learning note response');
    await expect(api.get(guideId, 'invalid')).rejects.toThrow('Invalid learning note identifier');
    await expect(api.save(guideId, nodeId, '0', 'x'.repeat(16_001))).rejects.toThrow('too long');
  });

  it('requires a nonzero saved revision for deletion', async () => {
    const request = vi.fn(async () => ({ deleted: true }));
    const api = createLearningNotesApi({ request });
    await expect(api.delete(guideId, nodeId, '0')).rejects.toThrow('Invalid saved note revision');
    await expect(api.delete(guideId, nodeId, '2')).resolves.toBeUndefined();
    expect(request).toHaveBeenCalledWith({
      path: `/learning/guides/${guideId}/nodes/${nodeId}/notes`,
      method: 'DELETE',
      body: { expectedRevision: '2' },
      recoverAuth: true,
    });
  });
});
