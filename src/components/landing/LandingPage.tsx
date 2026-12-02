import { LandingCta } from "./LandingCta";
import { LandingFeatures } from "./LandingFeatures";
import { LandingHero } from "./LandingHero";
import { LandingHowItWorks } from "./LandingHowItWorks";
import { LandingPlatforms } from "./LandingPlatforms";
import { LandingPrivacy } from "./LandingPrivacy";

export function LandingPage() {
  return (
    <div class="flex flex-col gap-14 py-8 sm:gap-16 sm:py-10 lg:py-12 [&>section+section]:border-t [&>section+section]:border-line [&>section+section]:pt-14 sm:[&>section+section]:pt-16">
      <LandingHero />
      <LandingHowItWorks />
      <LandingFeatures />
      <LandingPlatforms />
      <LandingPrivacy />
      <LandingCta />
      <footer class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-6 text-caption text-muted" aria-label="Landing footer">
        <span>Practice · Learn, track, and solve</span>
        <nav class="flex flex-wrap gap-4" aria-label="Landing sections">
          <a class="hover:text-brand hover:underline" href="#landing-features-heading">Features</a>
          <a class="hover:text-brand hover:underline" href="#landing-privacy-heading">Privacy & sharing</a>
        </nav>
      </footer>
    </div>
  );
}