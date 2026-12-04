# Phase 1 — Shared control refinement

Base: `design/component-semantics-phase-0`. This phase applies a few cross-screen patterns without changing backend/data contracts or introducing a component framework.

## Implemented

- Added `src/components/ui/IconAction.tsx` as a small, accessible, native-button action primitive. It supplies a 44px minimum hit target, readable focus/hover treatment, an accessible name, native hover tooltip and optional expanded/pressed/controls states. Disabled actions remain native disabled buttons.
- Reused `IconAction` through `ProfileIconAction`, the drawer close action in `AppSidebar`, and the desktop collapse/expand action in `AppShell`. The theme-cycle control remains intentionally independent and unchanged.
- Updated `TopicSortNav` from visually ambiguous dot-separated text actions to a grouped choice, with persistent selected styling and `aria-pressed` for its in-place sort operation. It is a button group rather than false navigation tabs.
- Added component tests for icon-action naming, expanded state, disabled action, and topic-sort selection.

## Design rules carried forward

Keep actual `<a href>` navigation as links even when it visually resembles a button. For true buttons, use `Button` or `IconAction`; do not make arbitrary spans clickable. Compact icon buttons require an accessible label and visible discovery hint. Retain the current theme variables and focus states; do not introduce new icon sets or dependencies.

The next planned Phase 2 owns editor-specific toolbars, guide block insertion, curriculum action hierarchy and assessment question navigation. Phase 1 deliberately does not preempt those workflows or add a speculative segmented-control/menu framework.

## Verification

- [x] Changes isolated to shared/icon-action callers and the existing topic-sort UI.
- [x] Focused non-Playwright unit test cases added.
- [ ] Typecheck, lint, unit tests and build require a Node workspace or CI execution. These were not executed here: this environment could not resolve github.com for a local clone.
- [ ] Manual light/dark, keyboard and mobile review should occur before merging.

No Playwright tests were added or executed. `main` remains unchanged.
