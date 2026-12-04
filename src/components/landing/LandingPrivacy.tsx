import { For } from "solid-js";
import { LANDING_PRIVACY } from "./landing-copy";
import { LandingSectionHeader } from "./LandingSectionHeader";

export function LandingPrivacy() {
  return (
    <section class="space-y-6" aria-labelledby="landing-privacy-heading">
      <LandingSectionHeader
        id="landing-privacy-heading"
        title={LANDING_PRIVACY.title}
        subtitle={LANDING_PRIVACY.subtitle}
      />
      <ul class="grid gap-4 sm:grid-cols-3">
        <For each={[...LANDING_PRIVACY.bullets]}>
          {(bullet) => (
            <li class="rounded-panel border border-line-soft bg-surface px-5 py-5 text-label leading-relaxed text-muted">
              <span class="mb-3 block h-1 w-8 rounded-full bg-brand" aria-hidden="true" />
              {bullet}
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
