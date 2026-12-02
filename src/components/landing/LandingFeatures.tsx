import { For } from "solid-js";
import { LANDING_FEATURES } from "./landing-copy";
import { LandingSectionHeader } from "./LandingSectionHeader";

export function LandingFeatures() {
  return (
    <section class="space-y-8" aria-labelledby="landing-features-heading">
      <LandingSectionHeader id="landing-features-heading" title={LANDING_FEATURES.title} />
      <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
        <For each={[...LANDING_FEATURES.items]}>
          {(item) => (
            <article class="h-full border-t-2 border-brand pt-1">
              <div class="h-full rounded-panel border border-line bg-surface p-5 sm:p-6">
                <h3 class="text-section font-semibold tracking-tight text-ink">{item.title}</h3>
                <p class="mt-1 text-label text-muted">{item.description}</p>
              </div>
            </article>
          )}
        </For>
      </div>
    </section>
  );
}