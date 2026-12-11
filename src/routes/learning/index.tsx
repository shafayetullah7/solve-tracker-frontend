import { Show } from "solid-js";
import { PublicPublicationCatalog } from "../../components/discover/PublicPublicationCatalog";
import { publishedStudyGuidesApi } from "../../lib/api/modules/study-guide-publications.api";
import { publicLearningOutlinesPath, publicStudyGuidePath, publicStudyGuidesPath } from "../../lib/discover/paths";

export default function PublicLearningCatalog() {
  return (
    <PublicPublicationCatalog
      title="Learning"
      description="Explore study guides shared by the Practice community and read the full lessons at your own pace."
      emptyTitle="No full study guides have been shared yet."
      emptyHint="You can browse the shorter learning outlines while you wait for guides to be published."
      action={<a class="ui-button" data-variant="secondary" href={publicLearningOutlinesPath()}>Browse learning outlines</a>}
      path={publicStudyGuidesPath}
      detailPath={publicStudyGuidePath}
      load={publishedStudyGuidesApi.catalog}
      summary={(item) => <Show when={item.description}><p class="line-clamp-3 wrap-anywhere text-muted">{item.description}</p></Show>}
      metadata={(item) => <span>{item.lessonCount} {item.lessonCount === 1 ? "step" : "steps"}</span>}
    />
  );
}
