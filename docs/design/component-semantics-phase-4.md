# Phase 4 — Discover, profiles and public pages

Branch: `design/component-semantics-phase-4` (stacked on Phase 3).
Scope: focused visual semantics improvements, no backend/routing/theme changes.

## Implemented

- **Discover onboarding goals:** The four mutually exclusive goal choices now use actual radio inputs inside a named radiogroup, with visual selected styling and keyboard focus treatment. The choice remains optional, as before, and the saved profile payload is unchanged.
- **Discover subnavigation:** Retains semantic links with `aria-current="page"`, but now uses a persistent selection underline and stronger hover/focus states. These remain destinations, not in-page tabs.
- **Profile visibility:** Groups public preview/copy actions separately from the Save control, preserving form, dirty state, server request and existing save selector used by regression tests.
- **People safety report:** The secondary report control now declares `aria-expanded` and `aria-controls`; its revealed textarea has an explicit label and a visually distinct inset form. Block and report callbacks remain unchanged.
- **Public landing/auth and account deletion:** Source reviewed and deliberately retained. Landing CTA/auth links already use correct navigation semantics; account deletion already has an isolated danger section.

## Verification

- [x] Changes kept on the Phase 4 branch, leaving main unmodified.
- [x] Added focused report disclosure test and profile grouping assertion.
- [x] No additional dependencies or browser automation.
- [ ] Typecheck, lint, Vitest and production build not executed from this environment. Run `pnpm typecheck && pnpm lint && pnpm exec vitest run && pnpm build` before merging.
- [ ] Review focus, mobile layout, light/dark appearance and native radio interaction in a real browser before release.

Next: Phase 5 — Consistency and regression review.
