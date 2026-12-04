# Phase 3 — Dashboard, problems and topics: action hierarchy

Base: `design/component-semantics-phase-2`. No API, routing, query shape or backend changes.

## Implemented

- **Dashboard toolbar:** keep browse/quick-filter destinations together inside the existing labelled `nav`, while visually separating the Refresh action. "Manage topics" becomes a conventional navigation link rather than another visually identical filter pill.
- **Problem rows:** keep problem detail/external Open as links and completion as a mutation button. Make More a clearly secondary disclosure with a chevron; Escape closes it and restores focus. Edit/Delete remain contextual actions with visible focus.
- **Topics management:** keep frequently used Rename directly available while placing destructive Delete in a labelled More disclosure. Existing delete confirmation handler is unchanged; Escape closes the disclosure and restores focus.
- **Problem filters:** relabel the advanced disclosure "Sort & topics" to distinguish it from search/status/platform. Show an applied-preference count only when advanced sort/topic/display preferences differ from defaults; the URL continues to be the source of truth.
- **Regression coverage:** update topics list tests for its contextual deletion action, and add a problem row Escape/focus test. Existing dashboard navigation and actions retain names and destinations.

## Deliberate non-changes

- No new abstraction for menus or additional dependencies.
- Status, platform, sort, order and page size remain native selects.
- Topic chips remain native checkboxes: selected styling is already present.
- Problem completion, deletion, topic mutation, search debounce, URL state and pagination logic were not modified.
- No Playwright tests or screenshots.

## Verification

- [x] Changes committed to dedicated branch.
- [x] Source reviewed and compare diff inspected.
- [x] Affected unit test sources updated.
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm exec vitest run` and `pnpm build` must run before merging; source review is not an execution pass.
- [ ] Manual keyboard, mobile and theme review required before production release.

Next: Phase 4 — Discover, profile and public pages.
