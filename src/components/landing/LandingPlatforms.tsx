import { For } from "solid-js";
import { LANDING_PLATFORMS } from "./landing-copy";
import { LANDING_PLATFORM_CELLS } from "./landing-platforms-data";
import { LandingPlatformTile } from "./LandingPlatformTile";
import { LandingSectionHeader } from "./LandingSectionHeader";

/** All supported judges at once: 16 tiles are short enough not to hide behind a toggle. */
export function LandingPlatforms() {
  return (
    <section aria-labelledby="landing-platforms-heading">
      <div class="mb-5">
        <LandingSectionHeader
          id="landing-platforms-heading"
          title="Coding platforms"
          subtitle="Keep your problems organized while solving them on their original sites."
        />
      </div>
      <ul class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4" aria-label="Supported judges">
        <For each={LANDING_PLATFORM_CELLS}>{(cell) => <li><LandingPlatformTile cell={cell} /></li>}</For>
      </ul>
      <p class="mt-4 text-label text-muted">{LANDING_PLATFORMS.otherJudges}</p>
    </section>
  );
}
