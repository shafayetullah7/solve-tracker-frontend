import type { TopicProgress, PlatformProgress } from "../api/modules/progress.api";
import type { ListProblemsQuery } from "../api/modules/problems.api";
import { DEFAULT_BROWSE_QUERY } from "../problems/browse-query";
import { problemsBrowseHref } from "../problems/paths";

/** These are saved-problem counts, not measures of topic mastery. */
export function topUnfinishedTopics(topics: readonly TopicProgress[], limit = 5): TopicProgress[] {
  return topics
    .filter((topic) => topic.unsolved > 0)
    .slice()
    .sort((a, b) => b.unsolved - a.unsolved || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }) || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, limit));
}

/** Browse the actual unsolved problems assigned to a topic, rather than a synthetic queue. */
export function unfinishedTopicHref(topicId: string): string {
  const query: ListProblemsQuery = { ...DEFAULT_BROWSE_QUERY, topicId, status: "unsolved" };
  return problemsBrowseHref(query);
}

/** Focus comparisons on platforms with saved problems; preserve counts from the API. */
export function activePlatformProgress(platforms: readonly PlatformProgress[]): PlatformProgress[] {
  return platforms.filter((platform) => platform.total > 0).slice()
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
}
