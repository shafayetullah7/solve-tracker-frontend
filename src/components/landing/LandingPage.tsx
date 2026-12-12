import { LandingCta } from "./LandingCta";
import { LandingFeatures } from "./LandingFeatures";
import { LandingHero } from "./LandingHero";
import { LandingHowItWorks } from "./LandingHowItWorks";
import { LandingPlatforms } from "./LandingPlatforms";
import { LandingPrivacy } from "./LandingPrivacy";

export function LandingPage() {
  return (
    <div class="flex flex-col gap-16 py-8 sm:gap-20 sm:py-12 lg:py-14">
      <LandingHero />
      <LandingHowItWorks />
      <LandingFeatures />
      <LandingPlatforms />
      <LandingPrivacy />
      <LandingCta />
      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-6 text-caption text-muted" aria-label="Landing footer">
        <span>Practice · Learn, track, and solve</span>
        <nav class="flex flex-wrap gap-x-4 gap-y-2" aria-label="Landing links">
          <a class="hover:text-brand hover:underline" href="/learning">Guides</a>
          <a class="hover:text-brand hover:underline" href="/practice-lists">Practice lists</a>
          <a class="hover:text-brand hover:underline" href="/starter-lists">Starter lists</a>
          <a class="hover:text-brand hover:underline" href="#landing-features-heading">Features</a>
          <a class="hover:text-brand hover:underline" href="#landing-privacy-heading">Privacy & sharing</a>
        </nav>
      </footer>
    </div>
  );
}