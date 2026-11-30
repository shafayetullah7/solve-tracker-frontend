import type { ApiClient } from '../client';
import { ApiError } from '../errors';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function route(guideId: string, nodeId: string) {
  if (!uuid.test(guideId) || !uuid.test(nodeId))
    throw new ApiError('contract', 'Invalid checklist identifier.');
  return `/learning/guides/${guideId}/nodes/${nodeId}/checklist`;
}

export function createLearningChecklistProgressApi(client: ApiClient) {
  return {
    async get(guideId: string, nodeId: string, signal?: AbortSignal): Promise<string[]> {
      const response = await client.request({ path: route(guideId, nodeId), signal, recoverAuth: true });
      if (!response || typeof response !== 'object' || Array.isArray(response))
        throw new ApiError('contract', 'Invalid checklist progress.');
      const data = response as Record<string, unknown>;
      if (data.nodeId !== nodeId || !Array.isArray(data.completedItemIds) ||
        !data.completedItemIds.every(id => typeof id === 'string' && id.length > 0 && id.length <= 64))
        throw new ApiError('contract', 'Invalid checklist progress.');
      return data.completedItemIds as string[];
    },
    async set(guideId: string, nodeId: string, itemId: string, complete: boolean,
      expectedContentRevision: string): Promise<void> {
      if (!itemId || itemId.length > 64 || !/^[1-9][0-9]*$/.test(expectedContentRevision))
        throw new ApiError('contract', 'Invalid checklist item or content revision.');
      const result = await client.request({
        path: route(guideId, nodeId) + '/items',
        method: 'PUT',
        body: { itemId, complete, expectedContentRevision },
        recoverAuth: true,
      });
      if (!result || typeof result !== 'object' || Array.isArray(result) ||
        (result as Record<string, unknown>).itemId !== itemId ||
        (result as Record<string, unknown>).complete !== complete)
        throw new ApiError('contract', 'Invalid checklist update receipt.');
    },
  };
}
