import { createMemo, createSignal, onSettled, For, Show } from "solid-js";
import { createPlatformsApi } from "../../lib/api/modules/platforms.api";
import type { PlatformListResponse } from "../../lib/api/modules/platforms.api";
import { useAuth } from "../../lib/auth/context";
import { LANDING_PLATFORMS } from "./landing-copy";
import { resolveAllPlatforms, type LandingPlatformCell } from "./landing-platforms-data";
import { LandingPlatformTile } from "./LandingPlatformTile";
import { LandingSectionHeader } from "./LandingSectionHeader";

// These supported judges are part of the initial HTML, independent of the API.
// The full list is loaded only when someone asks to see it.
const FEATURED_PLATFORMS: readonly LandingPlatformCell[] = [
  { slug: "atcoder", name: "AtCoder", baseUrl: "https://atcoder.jp" },
  { slug: "codeforces", name: "Codeforces", baseUrl: "https://codeforces.com" },
  { slug: "cses", name: "CSES", baseUrl: "https://cses.fi" },
  { slug: "leetcode", name: "LeetCode", baseUrl: "https://leetcode.com" },
];

const gridClass = "grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4";

export type LandingPlatformsProps = {
  listPlatforms?: (signal?: AbortSignal) => Promise<PlatformListResponse>;
};

export function LandingPlatforms(props: LandingPlatformsProps = {}) {
  const auth = useAuth();
  const [expanded, setExpanded] = createSignal(false);
  const [status, setStatus] = createSignal<"idle" | "loading" | "ready" | "error">("idle");
  const [entries, setEntries] = createSignal<PlatformListResponse["items"]>();
  let controller: AbortController | undefined;
  let inflight: Promise<void> | undefined;
  let disposed = false;

  async function loadCatalog(): Promise<void> {
    if (inflight) return inflight;
    const request = new AbortController();
    controller = request;
    setStatus("loading");
    const task = (async () => {
      try {
        const list = props.listPlatforms ?? ((signal?: AbortSignal) =>
          createPlatformsApi(auth.productClient).listPlatforms(signal));
        const { items } = await list(request.signal);
        if (disposed || request.signal.aborted) return;
        setEntries(items);
        setStatus("ready");
      } catch {
        if (!disposed && !request.signal.aborted) setStatus("error");
      } finally {
        if (controller === request) controller = undefined;
      }
    })();
    inflight = task;
    try {
      await task;
    } finally {
      if (inflight === task) inflight = undefined;
    }
  }

  function toggleCatalog() {
    if (expanded()) {
      setExpanded(false);
      // Do not discard a completed catalog; it can be reopened without fetching.
      // An in-flight request may finish and populate the cache without expanding.
      return;
    }
    setExpanded(true);
    if (status() === "idle" || status() === "error") void loadCatalog();
  }

  onSettled(() => {
    disposed = false;
    return () => {
      disposed = true;
      controller?.abort();
    };
  });

  const fullCatalog = createMemo(() => resolveAllPlatforms(entries()));
  const showingFull = () => expanded() && status() === "ready" && fullCatalog().length > 0;
  const platforms = () => showingFull() ? fullCatalog() : FEATURED_PLATFORMS;

  return (
    <section aria-labelledby="landing-platforms-heading">
      <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
        <LandingSectionHeader
          id="landing-platforms-heading"
          title="Coding platforms"
          subtitle="Keep your problems organized while solving them on their original sites."
        />
      </div>
      <ul class={gridClass} id="landing-platforms-list">
        <For each={platforms()}>{(cell) => <li><LandingPlatformTile cell={cell} /></li>}</For>
      </ul>
      <div class="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          class="ui-button"
          data-variant="secondary"
          aria-controls="landing-platforms-list"
          aria-expanded={expanded() ? "true" : "false"}
          onClick={toggleCatalog}
        >
          {expanded() ? "Show featured platforms" : "Show all platforms"}
        </button>
        <Show when={expanded() && status() === "loading"}>
          <span role="status" class="text-caption text-muted">Loading full platform list…</span>
        </Show>
        <Show when={expanded() && status() === "error"}>
          <span role="status" class="text-caption text-muted">{LANDING_PLATFORMS.gridLoadError}</span>
          <button type="button" class="ui-button" data-variant="secondary" onClick={() => void loadCatalog()}>
            Retry
          </button>
        </Show>
        <Show when={expanded() && status() === "ready" && fullCatalog().length === 0}>
          <span role="status" class="text-caption text-muted">The full platform list is empty. Featured platforms remain available.</span>
        </Show>
      </div>
    </section>
  );
}
