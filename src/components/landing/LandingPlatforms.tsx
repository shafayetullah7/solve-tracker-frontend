import { createMemo, createSignal, onSettled, For, Show } from "solid-js";
import { createPlatformsApi } from "../../lib/api/modules/platforms.api";
import type { PlatformListResponse } from "../../lib/api/modules/platforms.api";
import { useAuth } from "../../lib/auth/context";
import { LANDING_PLATFORMS } from "./landing-copy";
import { resolveAllPlatforms, type LandingPlatformCell } from "./landing-platforms-data";
import { LandingPlatformTile } from "./LandingPlatformTile";
import { LandingSectionHeader } from "./LandingSectionHeader";

// Small, already-supported representative catalog remains in the initial HTML.
// The API enhances this to the complete catalog without hiding marketing content.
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
  const [status, setStatus] = createSignal<"idle" | "loading" | "ready" | "error">("idle");
  const [entries, setEntries] = createSignal<PlatformListResponse["items"]>();
  let inflight: Promise<void> | undefined;
  let disposed = false;

  async function loadCatalog(): Promise<void> {
    if (inflight) return inflight;
    setStatus("loading");
    const task = (async () => {
      try {
        const list = props.listPlatforms ?? ((signal?: AbortSignal) =>
          createPlatformsApi(auth.productClient).listPlatforms(signal));
        const { items } = await list();
        if (!disposed) {
          setEntries(items);
          setStatus("ready");
        }
      } catch {
        if (!disposed) setStatus("error");
      }
    })();
    inflight = task;
    await task;
    inflight = undefined;
  }

  onSettled(() => {
    disposed = false;
    void loadCatalog();
    return () => { disposed = true; };
  });

  const fullCatalog = createMemo(() => resolveAllPlatforms(entries()));
  const platforms = () => fullCatalog().length > 0 ? fullCatalog() : FEATURED_PLATFORMS;

  return (
    <section aria-labelledby="landing-platforms-heading">
      <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
        <LandingSectionHeader
          id="landing-platforms-heading"
          title="Coding platforms"
          subtitle="Keep your problems organized while solving them on their original sites."
        />
        <Show when={status() === "loading"}>
          <span class="text-caption text-muted" role="status">Updating platform list…</span>
        </Show>
      </div>
      <ul class={gridClass}>
        <For each={platforms()}>{(cell) => <li><LandingPlatformTile cell={cell} /></li>}</For>
      </ul>
      <Show when={status() === "error"}>
        <div class="mt-4 flex flex-wrap items-center gap-3 text-caption text-muted" role="status">
          <span>{LANDING_PLATFORMS.gridLoadError}</span>
          <button type="button" class="font-medium text-brand underline-offset-2 hover:underline" onClick={() => void loadCatalog()}>
            Retry
          </button>
        </div>
      </Show>
    </section>
  );
}
