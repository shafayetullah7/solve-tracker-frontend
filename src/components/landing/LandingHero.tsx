import { PracticeMark } from "../brand/PracticeMark";
import { LandingAuthActions } from "./LandingAuthActions";
import { LANDING_HERO } from "./landing-copy";
import { LandingLibraryPreview } from "./LandingLibraryPreview";

export function LandingHero() {
  return (
    <section
      class="grid gap-10 lg:grid-cols-2 lg:items-center lg:gap-14"
      aria-labelledby="landing-hero-heading"
    >
      <div class="space-y-7">
        <PracticeMark class="h-11 w-11 text-brand" aria-hidden="true" />
        <h1
          id="landing-hero-heading"
          class="max-w-xl text-balance text-page font-semibold tracking-tight text-ink"
        >
          {LANDING_HERO.title}
        </h1>
        <p class="max-w-xl text-pretty text-body leading-7 text-muted">{LANDING_HERO.subtitle}</p>
        <div class="pt-1"><LandingAuthActions placement="hero" /></div>
      </div>
      <div class="lg:pl-2">
        <LandingLibraryPreview />
      </div>
    </section>
  );
}