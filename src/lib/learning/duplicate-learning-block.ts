import type { ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type Block = ReplaceNodeContentInput["blocks"][number];

/**
 * Return independent authoring content. Identity-bearing subrecords must
 * be regenerated so a copied activity never inherits a learner's response.
 * Diagram IDs are intentionally local to their graph and remain consistent
 * with its edges.
 */
export function duplicateLearningBlock(block: Block, newId: () => string): Block {
  switch (block.type) {
    case "activity":
      return { type: "activity", payload: {
        ...block.payload,
        activityId: newId(),
      } };
    case "checklist":
      return { type: "checklist", payload: {
        items: block.payload.items.map((item) => ({
          ...item, id: newId().slice(0, 8),
        })),
      } };
    case "diagram":
      return { type: "diagram", payload: {
        ...block.payload,
        nodes: block.payload.nodes.map((node) => ({ ...node })),
        edges: block.payload.edges.map((edge) => ({ ...edge })),
      } };
    default:
      // All other payloads are plain JSON with no author-local identity.
      return structuredClone(block);
  }
}
