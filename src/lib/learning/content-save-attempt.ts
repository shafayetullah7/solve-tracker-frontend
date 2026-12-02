import type { ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type Blocks = ReplaceNodeContentInput["blocks"];

export type PendingContentSave = {
  guideId: string;
  nodeId: string;
  revision: string;
  snapshot: string;
  operationId: string;
};

/**
 * Retry the same request with the same operationId after an ambiguous response.
 * Changing any part of the submitted request requires a new operationId.
 */
export function planContentSaveAttempt(
  previous: PendingContentSave | undefined,
  guideId: string,
  nodeId: string,
  revision: string,
  blocks: Blocks,
  newOperationId: () => string,
): PendingContentSave {
  const snapshot = JSON.stringify(blocks);
  if (
    previous?.guideId === guideId &&
    previous.nodeId === nodeId &&
    previous.revision === revision &&
    previous.snapshot === snapshot
  ) return previous;
  return { guideId, nodeId, revision, snapshot, operationId: newOperationId() };
}
