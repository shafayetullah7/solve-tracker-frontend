import type {
  createLearningGuidesApi,
  GuideListResponse,
  GuideResponse,
} from "../api/modules/learning-guides.api";
import { resumeHrefForGuide } from "../learning/resume-guide";

export const CONTINUE_LEARNING_LIMIT = 5;

type GuideListItem = GuideListResponse["items"][number];

export type DashboardContinueGuide = {
  guide: GuideResponse;
  resumeNodeId: string | null;
  progress: GuideListItem["summary"]["progress"];
  nextTitle: string | null;
  resumeHref: string;
  resumeLabel: "Continue" | "Open guide";
};

type LearningGuidesApi = ReturnType<typeof createLearningGuidesApi>;

export async function loadDashboardContinueLearning(
  api: LearningGuidesApi,
  signal?: AbortSignal,
): Promise<DashboardContinueGuide[]> {
  const list = await api.list(
    { page: 1, pageSize: CONTINUE_LEARNING_LIMIT, status: "active" },
    signal,
  );

  return list.items.map((guide) => {
    const resumeNodeId = guide.summary.resumeNodeId;
    const { href, label } = resumeHrefForGuide(guide.id, resumeNodeId);
    return {
      guide,
      resumeNodeId,
      progress: guide.summary.progress,
      nextTitle: guide.summary.nextTitle,
      resumeHref: href,
      resumeLabel: label,
    };
  });
}
