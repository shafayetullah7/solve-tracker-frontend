import { describe, expect, it, vi } from 'vitest';
import { createLearningChecklistProgressApi } from './learning-checklist-progress.api';

const guideId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const nodeId = '11111111-1111-4111-8111-111111111111';
const route = `/learning/guides/${guideId}/nodes/${nodeId}/checklist`;

describe('private learner checklist progress', () => {
  it('reads only returned checked items and persists explicit changes', async () => {
    const request = vi.fn(async ({ method }: { method?: string }) =>
      method === 'PUT' ? { itemId: 'item-a', complete: true }
        : { nodeId, completedItemIds: ['item-b'] });
    const api = createLearningChecklistProgressApi({ request } as never);
    expect(await api.get(guideId, nodeId)).toEqual(['item-b']);
    await api.set(guideId, nodeId, 'item-a', true, '2');
    expect(request).toHaveBeenNthCalledWith(2, {
      path: route + '/items',
      method: 'PUT',
      body: { itemId: 'item-a', complete: true, expectedContentRevision: '2' },
      recoverAuth: true,
    });
  });

  it('rejects malformed progress, stale revision syntax and mismatched acknowledgments', async () => {
    const request = vi.fn(async () => ({ nodeId: 'invalid', completedItemIds: [] }));
    const api = createLearningChecklistProgressApi({ request } as never);
    await expect(api.get(guideId, nodeId)).rejects.toThrow('Invalid checklist progress');
    await expect(api.set(guideId, nodeId, 'item-a', true, '0'))
      .rejects.toThrow('Invalid checklist item or content revision');
    await expect(api.set(guideId, nodeId, 'item-a', true, '2'))
      .rejects.toThrow('Invalid checklist update receipt');
  });
});
