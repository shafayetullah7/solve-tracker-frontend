# Phase 2 — Navigation and application shell refinement

Branch: `design/phase-2-navigation-shell` (stacked on Phase 1; do not merge intermediate work into main)

## Scope

Incremental, low-risk visual polish of navigation and shell. Preserve all routes, navigation behavior, keyboard support, theme preference semantics, sidebar-collapse persistence and mobile drawer access.

## Changes

- **Sidebar hierarchy:** Refined uppercase navigation group labels for deliberate typography, increased separation between groups, softened footer/divider borders, and safely truncated unusually long labels without affecting collapsed accessible labels.
- **Selected navigation:** Standardized active text/icon contrast and weight while preserving the existing slim left selection marker. No extra border on navigation controls.
- **Shell header:** Refined contextual label line-height and shrink behavior for long route names. Added a descriptive accessibility label for the section context.
- **Buttons and mobile drawer:** Consistent subtle icon-button transition with reduced-motion fallback, unified drawer elevation, and quieter mobile drawer/header borders.
- **Public mobile navigation:** Borderless menu button matching the icon-only control language; more deliberate popup corners. Updated initial focus selector to target links/buttons, since Appearance is no longer a select.

## Non-goals

- No menu redesign, route renaming, sidebar persistence changes or new navigation dependencies.
- No changes to auth/session handling.
- No reshaping learning editors or dashboard sections; those belong to Phases 3–4.
- Keep 44px-class primary touch targets and keyboard focus rings.

## Verification

- Standard frontend lint/typecheck/unit/build
- Live frontend/backend acceptance with disposable PostgreSQL
- Chromium learning browser acceptance including mobile navigation
- Public and authenticated screenshot matrices, 390px and 1440px, light and dark
- Manual visual follow-up: 320px, drawer open, sidebar collapsed/expanded, keyboard focus, long contextual breadcrumbs

## Acceptance criteria

- All CI green at final branch tip.
- No unexpected horizontal overflow in page/shell.
- Sidebar active state remains obvious across themes.
- Mobile navigation opens, closes, restores focus, and remains usable with the theme button.
- Existing chart, forms, editor, and route behavior unchanged.

## Status

Implementation committed. CI and screenshot comparisons must complete before sign-off.
