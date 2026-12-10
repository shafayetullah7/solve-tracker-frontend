import { useSearchParams } from "@solidjs/router";
import { createEffect, createSignal, For, Match, Show, Switch } from "solid-js";
import { DiscoverPersonRow } from "../../../components/discover/DiscoverPersonRow";
import { WorkspaceContentState } from "../../../components/app/WorkspaceContentState";
import { Button } from "../../../components/ui/Button";
import { LoadingPlaceholder } from "../../../components/ui/LoadingPlaceholder";
import { useAuth } from "../../../lib/auth/context";
import { discoverCopy } from "../../../lib/discover/copy";
import {
  createDiscoverApi,
  type DiscoverPeopleListResponse,
  type DiscoverPeopleQuery,
} from "../../../lib/api/modules/discover.api";

type PeoplePageRail = NonNullable<DiscoverPeopleQuery["rail"]>;

type Status = "idle" | "loading" | "ready" | "error";

export default function DiscoverPeoplePage() {
  const auth = useAuth();
  const api = createDiscoverApi(auth.productClient);
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = createSignal<Status>("idle");
  const [data, setData] = createSignal<DiscoverPeopleListResponse | undefined>();
  const [error, setError] = createSignal<string | undefined>();
  const [retry, setRetry] = createSignal(0);
  let generation = 0;
  const showingPreviousResults = () => Boolean(data()) && status() !== "ready";

  const rail = (): PeoplePageRail =>
    (params.rail as PeoplePageRail | undefined) ?? "peers";

  createEffect(
    () => [auth.status(), params.rail, params.page, params.goal, params.platform, params.topic, params.active, retry()] as const,
    ([authStatus, railParam, pageParam, goalParam, platform, topic, active]) => {
      const version = ++generation;
      if (authStatus !== "authenticated") {
        setData(undefined);
        setStatus("idle");
        setError(undefined);
        return;
      }
      setStatus("loading");
      setError(undefined);
      const page = Number(pageParam ?? 1) || 1;
      void api.listPeople({
        rail: (railParam as PeoplePageRail | undefined) ?? "peers",
        page,
        goal: goalParam === "interview" || goalParam === "contests" ||
          goalParam === "fundamentals" || goalParam === "coaching" ? goalParam : undefined,
        platform: platform as DiscoverPeopleQuery["platform"],
        topic: topic as string | undefined,
        active: active === "true" ? "true" : undefined,
      }).then((res) => {
        if (version !== generation) return;
        setData(res);
        setStatus("ready");
      }).catch((err: unknown) => {
        if (version !== generation) return;
        setError(err instanceof Error ? err.message : "Could not load people.");
        setStatus("error");
      });
      return () => { generation++; };
    },
  );

  return (
    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap gap-2">
        <select
          class="min-h-11 rounded-control border border-line bg-surface px-3"
          value={rail()}
          onChange={(e) => setParams({ rail: e.currentTarget.value, page: "1" })}
        >
          <option value="peers">People like you</option>
          <option value="ahead">A step ahead</option>
          <option value="same_goal">Same goal</option>
          <option value="consistent">Consistent practicers</option>
          <option value="active_week">Active this week</option>
          <option value="following">{discoverCopy("people.filters.following")}</option>
        </select>
      </div>
      <Show when={showingPreviousResults()}>
        <div role={status() === "error" ? "alert" : "status"} class="flex flex-wrap items-center gap-3 rounded-control border border-line bg-surface-muted px-3 py-3 text-sm text-muted">
          <span>{status() === "error" ? `Could not update people: ${error()}. Showing previous results.` : "Updating people… Previous results are temporarily read-only."}</span>
          <Show when={status() === "error"}><Button variant="secondary" onClick={() => setRetry((v) => v + 1)}>Retry</Button></Show>
        </div>
      </Show>
      <Switch>
        <Match when={status() === "loading" && !data()}>
          <LoadingPlaceholder lines={5} />
        </Match>
        <Match when={status() === "error" && !data()}>
          <WorkspaceContentState
            kind="error"
            title="Could not load people"
            description={error()}
            actions={<Button variant="secondary" onClick={() => setRetry((v) => v + 1)}>Try again</Button>}
          />
        </Match>
        <Match when={status() === "ready" || showingPreviousResults()}>
          <div inert={showingPreviousResults()} aria-busy={status() === "loading" ? "true" : "false"}>
            <For each={data()?.items ?? []} fallback={
              <WorkspaceContentState title="No people found" description="Try another filter." />
            }>
              {(person) => <DiscoverPersonRow person={person} />}
            </For>
          </div>
        </Match>
      </Switch>
    </div>
  );
}