import type { ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type Block = ReplaceNodeContentInput["blocks"][number];

/** Explicitly assign an identity to a legacy instructional activity.
 * No other payload is changed. No response data is created.
 */
export function enableLegacyActivityResponse(
  blocks: readonly Block[],
  index: number,
  newId: () => string,
): Block[] {
  const block = blocks[index];
  if (!block || block.type !== "activity" || block.payload.activityId) return [...blocks];
  const identity = newId();
  if (blocks.some((item) =>
    item.type === "activity" && item.payload.activityId === identity,
  )) throw new Error("Generated activity identity was not unique.");
  return blocks.map((item, i) => i === index && item.type === "activity"
    ? { ...item, payload: { ...item.payload, activityId: identity } }
    : item);
}
