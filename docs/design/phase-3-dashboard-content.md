# Phase 3 — Dashboard and content presentation

Branch: `design/phase-3-dashboard-content` (stacked on Phases 0–2; not merged into `main`).

## Goal

Improve dashboard scanability and visual priority without changing loading contracts,
routing, data calculation, mutation actions, or library behavior.

## Completed refinements

- **Statistics strip:** Stronger numeric hierarchy (tabular figures, tighter leading),
  smaller supporting labels, quieter dividers and better small-viewport spacing.
  Existing solved/remaining/complete counts and percentage calculations unchanged.
- **Continue learning:** Featured guide heading scales more deliberately; progress
  and Resume are more clearly grouped. Secondary guide cards have quieter frames
  and separators. All guide actions and progress calculation remain unchanged.
- **Practice preview and queues:** Removed per-item border from dashboard problem
  preview rows nested inside already-bordered panels; queue lists use low-contrast
  dividers. Problem-title text is clearer, while dates and metadata remain secondary.
- **Activity:** Reduced surrounding border emphasis and aligned heading typography.
  Chart and accessible tabular alternative remain untouched semantically.
- **Quick actions:** Neutralized overly prominent filter pills. Focus rings and
  reduced-motion support remain. Refetch behavior unchanged.
- **Problem library:** Modest padding, line height and hover rhythm improvements,
  preserving all action layout, completion toggles, status and overflow handling.

## Non-goals

Do not introduce gradients, animation libraries, new metrics, chart dependencies,
altered data fetching, routing changes, or a new design system. The landing page,
profile and detailed study editor are Phase 4 scope.

## Verification gates

1. Frontend typecheck, lint, Vitest, production build.
2. Backend+frontend live integration and disposable PostgreSQL Chromium acceptance.
3. Public and authenticated screenshots (light/dark, desktop/mobile).
4. Review initial viewport and long/empty data cases; inspect dark mode contrast.
5. Preserve keyboard focus, label semantics, chart table accessibility, and
   no unexpected page-wide horizontal overflow.

## Status

Implemented on the branch; GitHub Actions results and visual review to be
recorded at final branch tip. Do not merge before final verification.
