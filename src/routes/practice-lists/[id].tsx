import { useLocation, useParams } from "@solidjs/router";
import { PublicListDetail } from "../../components/discover/PublicListDetail";
import { createPracticeListsActions, publicPracticeListsApi } from "../../lib/api/modules/practice-lists.api";
import { useAuth } from "../../lib/auth/context";
import { publicPracticeListPath, publicPracticeListsPath } from "../../lib/discover/paths";

export default function PracticeListPage() {
  const params = useParams();
  const location = useLocation();
  const actions = createPracticeListsActions(useAuth().productClient);

  async function loadDetail(id: string, signal: AbortSignal) {
      const list = await publicPracticeListsApi.detail(id, signal);
      return {
        name: list.title,
        description: list.description,
        total: list.problemCount,
        problems: list.problems,
        revision: list.revision,
        credit: {
          label: `${list.author.name} (@${list.author.handle})`,
          href: publicPracticeListsPath({ author: list.author.handle }),
        },
      };
  }

  return <PublicListDetail
    id={params.id ?? ""}
    section="Practice Lists"
    backHref={`/practice-lists${location.search}`}
    href={(id) => `${publicPracticeListPath(id)}${location.search}`}
    detail={loadDetail}
    library={actions.library}
    copy={(id, detail) => detail.revision ? actions.copy(id, detail.revision) : Promise.resolve("unavailable")}
  />;
}
