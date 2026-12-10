import { useParams } from "@solidjs/router";
import { PublicListDetail } from "../../components/discover/PublicListDetail";
import { createStarterListActions, starterCatalogApi } from "../../lib/api/modules/starter-catalog.api";
import { useAuth } from "../../lib/auth/context";
import { publicStarterListPath } from "../../lib/discover/paths";

export default function StarterListPage() {
  const params = useParams();
  const actions = createStarterListActions(useAuth().productClient);
  return <PublicListDetail
    id={params.slug ?? ""}
    section="Starter Lists"
    backHref="/starter-lists"
    href={publicStarterListPath}
    detail={starterCatalogApi.detail}
    library={actions.library}
    copy={actions.copy}
  />;
}
