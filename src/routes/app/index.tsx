import { Title } from "@solidjs/meta";
import { createEffect, createMemo, createSignal, Match, onCleanup, Show, Switch } from "solid-js";
import { DashboardActivitySection } from "../../components/dashboard/DashboardActivitySection";
import { DashboardContinueLearningSection } from "../../components/dashboard/DashboardContinueLearningSection";
import { DashboardContinuePracticeSection } from "../../components/dashboard/DashboardContinuePracticeSection";
import { LearningWelcomeBanner } from "../../components/dashboard/LearningWelcomeBanner";
import { WorkspaceContentState } from "../../components/app/WorkspaceContentState";
import { DashboardPageHeader } from "../../components/dashboard/DashboardPageHeader";
import { DashboardPlatformGrid } from "../../components/dashboard/DashboardPlatformGrid";
import { DashboardQueueGrid } from "../../components/dashboard/DashboardQueueGrid";
import { DashboardStatsStrip } from "../../components/dashboard/DashboardStatsStrip";
import { AppPageContainer } from "../../components/app/AppPageContainer";
import { DashboardToolbar } from "../../components/dashboard/DashboardToolbar";
import { DashboardPracticeInsights } from "../../components/dashboard/DashboardPracticeInsights";
import { Button } from "../../components/ui/Button";
import { LoadingPlaceholder } from "../../components/ui/LoadingPlaceholder";
import { useAuth } from "../../lib/auth/context";
import {
  createProgressApi,
  type PlatformProgress,
  type ProgressActivityResponse,
  type ProgressCounts,
  type TopicProgress,
} from "../../lib/api/modules/progress.api";
import { createProblemsApi } from "../../lib/api/modules/problems.api";
import { createLearningGuidesApi } from "../../lib/api/modules/learning-guides.api";
import {
  loadDashboardContinueLearning,
  type DashboardContinueGuide,
} from "../../lib/dashboard/load-dashboard-continue-learning";
import {
  loadDashboardPreviews,
  type DashboardPreviews,
} from "../../lib/dashboard/load-dashboard-previews";
import { learningSavedGuidesPath } from "../../lib/learning/paths";
import { problemListMessage, progressMessage } from "../../lib/problems/messages";
import { DiscoverPeopleLikeYouCard } from "../../components/dashboard/DiscoverPeopleLikeYouCard";
import { DiscoverBenchmarkCard } from "../../components/dashboard/DiscoverBenchmarkCard";
import { DiscoverLaunchBanner } from "../../components/dashboard/DiscoverLaunchBanner";

type DomainStatus = "idle" | "loading" | "ready" | "error";

const ACTIVITY_WEEKS = 12;

function latestWeekCounts(data: ProgressActivityResponse | undefined) {
  const week = data?.weeks.at(-1);
  return { added: week?.added ?? 0, solved: week?.solved ?? 0 };
}

export default function DashboardPage() {
  const auth = useAuth();
  const progressApi = createProgressApi(auth.productClient);
  const problemsApi = createProblemsApi(auth.productClient);
  const learningGuidesApi = createLearningGuidesApi(auth.productClient);

  const [summaryStatus, setSummaryStatus] = createSignal<DomainStatus>("idle");
  const [overall, setOverall] = createSignal<ProgressCounts | undefined>();
  const [topics, setTopics] = createSignal<TopicProgress[]>([]);
  const [platforms, setPlatforms] = createSignal<PlatformProgress[]>([]);
  const [summaryError, setSummaryError] = createSignal<string | undefined>();

  const [previewsStatus, setPreviewsStatus] = createSignal<DomainStatus>("idle");
  const [previews, setPreviews] = createSignal<DashboardPreviews | undefined>();
  const [previewsError, setPreviewsError] = createSignal<string | undefined>();

  const [activityStatus, setActivityStatus] = createSignal<DomainStatus>("idle");
  const [activity, setActivity] = createSignal<ProgressActivityResponse | undefined>();
  const [activityError, setActivityError] = createSignal<string | undefined>();

  const [learningStatus, setLearningStatus] = createSignal<DomainStatus>("idle");
  const [learningItems, setLearningItems] = createSignal<DashboardContinueGuide[]>([]);
  const [learningError, setLearningError] = createSignal<string | undefined>();

  let summaryAbort: AbortController | undefined;
  let previewsAbort: AbortController | undefined;
  let activityAbort: AbortController | undefined;
  let learningAbort: AbortController | undefined;

  const isRefreshing = createMemo(
    () =>
      summaryStatus() === "loading" ||
      previewsStatus() === "loading" ||
      activityStatus() === "loading" ||
      learningStatus() === "loading",
  );

  async function loadPreviews() {
    previewsAbort?.abort();
    const controller = new AbortController();
    previewsAbort = controller;
    const { signal } = controller;

    setPreviewsStatus("loading");
    setPreviewsError(undefined);
    try {
      const data = await loadDashboardPreviews(problemsApi, signal);
      if (signal.aborted) return;
      setPreviews(data);
      setPreviewsStatus("ready");
    } catch (error) {
      if (signal.aborted) return;
      setPreviewsStatus("error");
      setPreviewsError(problemListMessage(error));
    }
  }

  async function loadActivity() {
    activityAbort?.abort();
    const controller = new AbortController();
    activityAbort = controller;
    const { signal } = controller;

    setActivityStatus("loading");
    setActivityError(undefined);
    try {
      const data = await progressApi.getActivity(ACTIVITY_WEEKS, signal);
      if (signal.aborted) return;
      setActivity(data);
      setActivityStatus("ready");
    } catch (error) {
      if (signal.aborted) return;
      setActivityStatus("error");
      setActivityError(problemListMessage(error));
    }
  }

  async function loadContinueLearning() {
    learningAbort?.abort();
    const controller = new AbortController();
    learningAbort = controller;
    const { signal } = controller;

    setLearningStatus("loading");
    setLearningError(undefined);
    try {
      const data = await loadDashboardContinueLearning(learningGuidesApi, signal);
      if (signal.aborted) return;
      setLearningItems(data);
      setLearningStatus("ready");
    } catch (error) {
      if (signal.aborted) return;
      setLearningStatus("error");
      setLearningError(problemListMessage(error));
    }
  }

  async function loadSummaries() {
    summaryAbort?.abort();
    const controller = new AbortController();
    summaryAbort = controller;
    setSummaryStatus("loading");
    setSummaryError(undefined);
    try {
      const data = await progressApi.getSummaries(controller.signal);
      if (controller.signal.aborted) return;
      setOverall(data.overall);
      setTopics(data.topics);
      setPlatforms(data.platforms);
      setSummaryStatus("ready");
    } catch (error) {
      if (controller.signal.aborted) return;
      setOverall(undefined);
      setTopics([]);
      setPlatforms([]);
      setSummaryStatus("error");
      setSummaryError(progressMessage(error));
    }
  }

  function refreshDashboard() {
    void loadSummaries();
    void loadPreviews();
    void loadActivity();
    void loadContinueLearning();
  }

  createEffect(
    () => auth.status(),
    (status) => {
      if (status !== "authenticated") return;
      refreshDashboard();
    },
  );

  onCleanup(() => {
    summaryAbort?.abort();
    previewsAbort?.abort();
    activityAbort?.abort();
    learningAbort?.abort();
  });

  const week = () => latestWeekCounts(activity());

  return (
    <AppPageContainer layout="wide">
      <Title>Dashboard — Practice</Title>
      <DashboardPageHeader platforms={summaryStatus() === "ready" ? platforms() : undefined} />

      <Show
        when={auth.status() === "authenticated"}
        fallback={<LoadingPlaceholder variant="block" />}
      >
        <div class="space-y-8 lg:space-y-10">
          <LearningWelcomeBanner authStatus={() => auth.status()} />

          <section aria-labelledby="dashboard-continue-work" class="space-y-4">
            <div>
              <h2 id="dashboard-continue-work" class="text-xl font-semibold tracking-tight">Continue your work</h2>
              <p class="mt-1 text-sm text-muted">Get back to a learning path or choose an unsolved problem.</p>
            </div>
            <div class="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
              <DashboardContinueLearningSection
                status={learningStatus()}
                items={learningItems()}
                errorMessage={learningError()}
                onRetry={() => void loadContinueLearning()}
              />
              <DashboardContinuePracticeSection
                status={previewsStatus()}
                problems={previews()?.focus ?? []}
                errorMessage={previewsError()}
                onRetry={() => void loadPreviews()}
              />
            </div>
          </section>

          <section aria-labelledby="overview-coding-progress" class="space-y-4">
            <header>
              <h2 id="overview-coding-progress" class="text-xl font-semibold tracking-tight">Problem progress</h2>
              <p class="mt-1 text-sm text-muted">Solved and remaining problems in your library.</p>
            </header>
            <Switch>
            <Match when={summaryStatus() === "ready" && overall()}>
              {(counts) => (
                <>
                  <DashboardToolbar
                    total={counts().total}
                    unsolvedCount={counts().unsolved}
                    untaggedCount={
                      previewsStatus() === "ready" ? previews()?.untaggedTotal : undefined
                    }
                    onRefresh={refreshDashboard}
                    refreshing={isRefreshing()}
                  />
                  <DashboardStatsStrip
                    counts={counts()}
                    platformCount={platforms().length}
                    weekSolved={activityStatus() === "ready" ? week().solved : undefined}
                    weekAdded={activityStatus() === "ready" ? week().added : undefined}
                  />
                </>
              )}
            </Match>
            <Match when={summaryStatus() === "loading" || summaryStatus() === "idle"}>
              <LoadingPlaceholder variant="block" />
            </Match>
            <Match when={summaryStatus() === "error"}>
              <WorkspaceContentState
                kind="error"
                title="Could not load problem progress"
                description={summaryError()}
                actions={<Button variant="secondary" onClick={() => void loadSummaries()}>Try again</Button>}
              />
            </Match>
          </Switch>
          </section>

          <DashboardActivitySection
            status={activityStatus()}
            data={activity()}
            errorMessage={activityError()}
            onRetry={() => void loadActivity()}
          />

          <section aria-labelledby="dashboard-practice-lists" class="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-line bg-surface p-5">
            <div>
              <h2 id="dashboard-practice-lists" class="text-section font-semibold">Practice lists</h2>
              <p class="mt-1 text-sm text-muted">Find problem lists shared by other Practice users.</p>
            </div>
            <a class="ui-button" data-variant="secondary" href="/practice-lists">See what people are practicing</a>
          </section>
          <section aria-labelledby="dashboard-public-learning" class="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-line bg-surface p-5">
            <div>
              <h2 id="dashboard-public-learning" class="text-section font-semibold">Public study guides</h2>
              <p class="mt-1 text-sm text-muted">Read full study guides shared by other Practice users.</p>
            </div>
            <div class="flex flex-wrap gap-2">
              <a class="ui-button" data-variant="secondary" href="/learning">See what people are learning</a>
              <a class="ui-button" data-variant="ghost" href={learningSavedGuidesPath()}>Saved public guides</a>
            </div>
          </section>
          <DiscoverLaunchBanner />
          <DiscoverBenchmarkCard />

          <section aria-labelledby="dashboard-recent-history" class="space-y-4">
            <div>
              <h2 id="dashboard-recent-history" class="text-xl font-semibold tracking-tight">Recent problem history</h2>
              <p class="mt-1 text-sm text-muted">Review what you added and what you finished.</p>
            </div>
            <DashboardQueueGrid
              status={previewsStatus()}
              recentAdded={previews()?.recentAdded ?? []}
              recentSolved={previews()?.recentSolved ?? []}
              errorMessage={previewsError()}
              onRetry={() => void loadPreviews()}
            />
          </section>

          <section aria-labelledby="overview-breakdown" class="space-y-4">
            <div>
              <h2 id="overview-breakdown" class="text-xl font-semibold tracking-tight">Practice insights</h2>
              <p class="mt-1 text-sm text-muted">Find unfinished topics and compare the problems saved across platforms.</p>
            </div>
            <Switch>
              <Match when={summaryStatus() === "idle" || summaryStatus() === "loading"}>
                <div class="grid min-w-0 gap-4 lg:grid-cols-2">
                  <LoadingPlaceholder variant="block" />
                  <LoadingPlaceholder variant="block" />
                </div>
              </Match>
              <Match when={summaryStatus() === "error"}>
                <WorkspaceContentState
                  kind="error"
                  title="Could not load practice insights"
                  actions={<Button variant="secondary" onClick={() => void loadSummaries()}>Try again</Button>}
                />
              </Match>
              <Match when={summaryStatus() === "ready"}>
                <div class="grid min-w-0 gap-6 lg:grid-cols-2 lg:items-start">
                  <DashboardPracticeInsights topics={topics()} />
                  <DashboardPlatformGrid platforms={platforms()} />
                </div>
              </Match>
            </Switch>
            <DiscoverPeopleLikeYouCard />
          </section>
        </div>
      </Show>
    </AppPageContainer>
  );
}