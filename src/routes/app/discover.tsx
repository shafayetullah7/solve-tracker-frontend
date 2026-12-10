import { Title } from "@solidjs/meta";
import { createEffect, createSignal, onCleanup, Show, type ParentProps } from "solid-js";
import { WorkspacePageHeader } from "../../components/app/WorkspacePageHeader";
import { AppPageContainer } from "../../components/app/AppPageContainer";
import { DiscoverOptInBanner } from "../../components/discover/DiscoverOptInBanner";
import { DiscoverSearch } from "../../components/discover/DiscoverSearch";
import { DiscoverSubNav } from "../../components/discover/DiscoverSubNav";
import { useAuth } from "../../lib/auth/context";
import { discoverCopy } from "../../lib/discover/copy";
import {
  bindDiscoverTrackFlush,
  flushDiscoverEvents,
  initDiscoverTrack,
  trackDiscoverEvent,
} from "../../lib/discover/track";
import { createProfileApi } from "../../lib/api/modules/profile.api";

export default function DiscoverLayout(props: ParentProps) {
  const auth = useAuth();
  const profileApi = createProfileApi(auth.productClient);
  const [privateViewer, setPrivateViewer] = createSignal(false);

  createEffect(
    () => auth.status(),
    (status) => {
      if (status !== "authenticated") return;
      initDiscoverTrack(auth.productClient);
      trackDiscoverEvent("discover_open", "discover");
      onCleanup(bindDiscoverTrackFlush());
      onCleanup(() => {
        void flushDiscoverEvents();
      });
    },
  );

  createEffect(
    () => auth.status(),
    (status) => {
      if (status !== "authenticated") return;
      void profileApi.getProfile().then(
        (profile) => setPrivateViewer(profile.practiceVisibility === "private"),
        () => setPrivateViewer(false),
      );
    },
  );

  return (
    <AppPageContainer layout="wide">
      <Title>{discoverCopy("discover.pageTitle")}</Title>
      <div class="mb-8 flex flex-col gap-5">
        <WorkspacePageHeader eyebrow="Explore" title={discoverCopy("discover.pageTitle")} description={discoverCopy("discover.pageSubtitle")} actions={<DiscoverSearch />} />
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <DiscoverSubNav />
          <a class="ui-button" data-variant="secondary" href="/starter-lists">Browse starter lists</a>
        </div>
      </div>
      <Show when={privateViewer()}>
        <div class="mb-6">
          <DiscoverOptInBanner />
        </div>
      </Show>
      {props.children}
    </AppPageContainer>
  );
}