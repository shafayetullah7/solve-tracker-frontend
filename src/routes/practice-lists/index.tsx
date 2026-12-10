import { For, Show } from "solid-js";
import { PublicPublicationCatalog } from "../../components/discover/PublicPublicationCatalog";
import { PlatformMark } from "../../components/platforms/PlatformMark";
import { publicPracticeListsApi } from "../../lib/api/modules/practice-lists.api";
import { publicPracticeListPath, publicPracticeListsPath } from "../../lib/discover/paths";

export default function PublicPracticeLists() {
  return <PublicPublicationCatalog
    title="Practice Lists"
    description="Explore problem lists shared by the Practice community."
    emptyTitle="No practice lists found."
    emptyHint="Try another topic or browse the starter lists curated by Practice."
    path={publicPracticeListsPath}
    detailPath={publicPracticeListPath}
    load={publicPracticeListsApi.catalog}
    headerAction={<a class="ui-button" data-variant="secondary" href="/starter-lists">Starter Lists by Practice</a>}
    summary={(item) => <Show when={item.description}><p class="text-muted">{item.description}</p></Show>}
    metadata={(item) => <>
      <span>{item.problemCount} {item.problemCount === 1 ? "problem" : "problems"}</span>
      <For each={item.platforms.slice(0, 3)}>{(slug) => <PlatformMark slug={slug} />}</For>
    </>}
  />;
}
