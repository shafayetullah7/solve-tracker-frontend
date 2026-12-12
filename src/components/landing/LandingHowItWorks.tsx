import { For } from "solid-js";
import { LANDING_HOW_IT_WORKS } from "./landing-copy";
import { LandingSectionHeader } from "./LandingSectionHeader";

export function LandingHowItWorks() {
  return (
    <section class="space-y-7" aria-labelledby="landing-steps-heading">
      <LandingSectionHeader
        id="landing-steps-heading"
        title={LANDING_HOW_IT_WORKS.title}
        subtitle={LANDING_HOW_IT_WORKS.subtitle}
      />
      <ol class="grid gap-x-6 gap-y-7 sm:grid-cols-2 lg:grid-cols-4">
        <For each={[...LANDING_HOW_IT_WORKS.steps]}>
          {(step, index) => (
            <li class="min-w-0">
              <div class="mb-2 flex items-center gap-2.5">
                <span class="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-brand/10 text-caption font-semibold tabular-nums text-brand" aria-hidden="true">
                  {index() + 1}
                </span>
                <h3 class="text-label font-semibold text-ink">{step.title}</h3>
              </div>
              <p class="text-label leading-relaxed text-muted">{step.body}</p>
            </li>
          )}
        </For>
      </ol>
    </section>
  );
}
