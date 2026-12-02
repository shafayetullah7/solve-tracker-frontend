import type { ApiClient } from '../client';
import { ApiError } from '../errors';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const revision = /^(0|[1-9][0-9]*)$/;

export type LearningNote = {
  nodeId: string;
  body: string;
  revision: string;
  updatedAt: string | null;
};

function route(guideId: string, nodeId: string) {
  if (!uuid.test(guideId) || !uuid.test(nodeId))
    throw new ApiError('contract', 'Invalid learning note identifier.');
  return `/learning/guides/${guideId}/nodes/${nodeId}/notes`;
}

function decode(value: unknown): LearningNote {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new ApiError('contract', 'Invalid learning note response.');
  const row = value as Record<string, unknown>;
  if (typeof row.nodeId !== 'string' || !uuid.test(row.nodeId) ||
      typeof row.body !== 'string' || row.body.length > 16_000 ||
      typeof row.revision !== 'string' || !revision.test(row.revision) ||
      !(row.updatedAt === null || typeof row.updatedAt === 'string'))
    throw new ApiError('contract', 'Invalid learning note response.');
  return row as LearningNote;
}

export function createLearningNotesApi(client: ApiClient) {
  return {
    async get(guideId: string, nodeId: string, signal?: AbortSignal): Promise<LearningNote> {
      return decode(await client.request({ path: route(guideId, nodeId), signal, recoverAuth: true }));
    },
    async save(guideId: string, nodeId: string, expectedRevision: string, body: string): Promise<LearningNote> {
      if (!revision.test(expectedRevision) || body.length > 16_000)
        throw new ApiError('contract', 'Invalid note revision or note is too long.');
      return decode(await client.request({
        path: route(guideId, nodeId), method: 'PUT', body: { expectedRevision, body }, recoverAuth: true,
      }));
    },
    async delete(guideId: string, nodeId: string, expectedRevision: string): Promise<void> {
      if (!/^[1-9][0-9]*$/.test(expectedRevision))
        throw new ApiError('contract', 'Invalid saved note revision.');
      const response = await client.request({
        path: route(guideId, nodeId), method: 'DELETE', body: { expectedRevision }, recoverAuth: true,
      });
      if (!response || typeof response !== 'object' || Array.isArray(response) ||
        (response as Record<string, unknown>).deleted !== true)
        throw new ApiError('contract', 'Invalid note deletion receipt.');
    },
  };
}
