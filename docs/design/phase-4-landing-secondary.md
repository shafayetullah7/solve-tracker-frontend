# Phase 4 — Landing page and secondary screens

Branch: `design/phase-4-landing-secondary` stacked on Phases 0–3.

## Intent

Refine the landing page's first impression and extend shared visual treatments
to the guide library, profile sections, and loading screen. Preserve existing
SolidJS rendering, routes, CTA and session behavior, editor functionality,
accessibility semantics, and Tailwind v4 tokens.

## Changes

- Landing hero: clearer headline scale and rhythm at mobile and large widths,
  slightly more generous desktop reading size without adding fonts.
- Landing sections: distinguish headings from body typography and rely on
  whitespace between sections rather than repeated full-width divider rules.
- Feature cards: remove redundant accent-top-plus-card framing; use a single
  quiet panel boundary and comfortable description leading.
- Workspace illustration: keep its illustrative disclosure and progress
  semantics, but remove nested guide card border and quiet separators.
- Steps, privacy and closing CTA: harmonize separators and spacing with
  the revised landing hierarchy; retain the existing green palette.
- Learning guide library: soften panel frames and separators, improve title
  line-height and keep primary resume, overview, archive, search and paging
  actions unchanged.
- Profile: align section frames and entry title typography with the shared
  panel treatment; leave dialog logic and data mutations untouched.
- Loading: reduce the oversized low-opacity mark while keeping the
  accessible loading status and layout.

## Intentional exclusions

No new UI frameworks, dependencies, gradients or unnecessary animations.
No changes to study-guide JSON import, tree editing, personal notes, data
fetching, authentication, security, or navigation architecture. No global
new layout abstractions.

## Verification matrix

- Frontend typecheck, lint, tests and production build
- PostgreSQL integration and Chrome browser acceptance
- Landing browser scenarios and light/dark screenshot matrix at 390px/1440px
- Authenticated guide library and profile snapshots in both themes
- Manual review of very narrow viewports, interactive states and lower
  regions of nested workspace scrollers

## Status

Implementation committed. Record final CI and screenshot verification before
considering Phase 4 signed off.
