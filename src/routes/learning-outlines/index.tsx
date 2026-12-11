import { For } from "solid-js";
import { PublicPublicationCatalog } from "../../components/discover/PublicPublicationCatalog";
import { publicLearningOutlinesApi } from "../../lib/api/modules/learning-outlines.api";
import { publicLearningOutlinePath, publicLearningOutlinesPath, publicStudyGuidesPath } from "../../lib/discover/paths";

export default function LearningOutlines() {
  return <PublicPublicationCatalog
    title="Learning Outlines"
    description="See what people are learning and find a goal or milestone to try yourself."
    emptyTitle="No learning outlines have been shared yet."
    emptyHint="Published outlines will appear here."
    action={<a class="ui-button" data-variant="secondary" href={publicStudyGuidesPath()}>Browse full study guides</a>}
    path={publicLearningOutlinesPath}
    detailPath={publicLearningOutlinePath}
    load={publicLearningOutlinesApi.catalog}
    summary={(item) => (
      <div class="space-y-2">
        <p class="break-words text-muted">{item.goal}</p>
        <ol class="list-decimal space-y-1 pl-5 text-sm text-muted" aria-label="Milestone preview">
          <For each={item.milestonePreview}>{(milestone) => <li class="break-words">{milestone}</li>}</For>
        </ol>
      </div>
    )}
  />;
}
