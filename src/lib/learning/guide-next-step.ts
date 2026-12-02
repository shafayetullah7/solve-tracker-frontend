import type { NodeResponse } from "../api/modules/learning-guides.api";

export type GuideNextStep = {
  node: NodeResponse | undefined;
  reason: "resume" | "required" | "review" | "optional" | "empty";
};

/** Use server curriculum order and the persisted resume position, without inventing a score. */
export function chooseGuideNextStep(
  nodes: readonly NodeResponse[],
  resumeNodeId: string | null | undefined,
): GuideNextStep {
  if (nodes.length === 0) return { node: undefined, reason: "empty" };
  if (!nodes.some((node) => node.required)) return { node: nodes[0], reason: "optional" };
  const incomplete = nodes.find((node) => node.required && !node.completed);
  if (!incomplete) return { node: nodes[0], reason: "review" };
  const resume = nodes.find((node) => node.id === resumeNodeId);
  if (resume && !resume.completed) return { node: resume, reason: "resume" };
  return { node: incomplete, reason: "required" };
}
