import { For } from "solid-js";
import { Dynamic } from "@solidjs/web";
import { IconCheck, IconGlobe, IconLock } from "../../icons";
import { LANDING_PRIVACY } from "./landing-copy";
import { LandingSectionHeader } from "./LandingSectionHeader";

const PRIVACY_ICONS = [IconLock, IconGlobe, IconCheck];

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
          {(bullet, index) => (
            <li class="rounded-panel border border-line-soft bg-surface px-5 py-5 text-label leading-relaxed text-muted">
              <Dynamic component={PRIVACY_ICONS[index()]} class="mb-3 block size-5 text-brand" />
              {bullet}
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}
