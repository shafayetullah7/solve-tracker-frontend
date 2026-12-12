import { LandingAuthActions } from "./LandingAuthActions";
import { useAuth } from "../../lib/auth/context";
import { LANDING_CTA } from "./landing-copy";

export function LandingCta() {
  const auth = useAuth();
  return (
    <section
      class="rounded-panel border border-brand/20 bg-brand-soft px-6 py-7 text-center sm:px-10 sm:py-8"
      aria-labelledby="landing-cta-heading"
    >
      <h2 id="landing-cta-heading" class="text-2xl font-semibold tracking-tight text-ink">
        {auth.status() === "authenticated" ? "Continue your learning" : LANDING_CTA.title}
      </h2>
      <p class="mx-auto mt-2 max-w-md text-pretty text-label leading-relaxed text-muted">
        {auth.status() === "authenticated" ? "Pick up where you left off in your workspace." : LANDING_CTA.description}
      </p>
      <div class="mt-5 flex justify-center"><LandingAuthActions placement="footer" /></div>
    </section>
  );
}