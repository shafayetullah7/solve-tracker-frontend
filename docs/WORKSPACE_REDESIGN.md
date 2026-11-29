# Authenticated workspace redesign

Branch: feature/workspace-redesign, based on feature/learning-guides.

## Direction

Editorial + Precision: neutral surfaces, restrained teal accents, strong hierarchy, readable educational content and compact productive controls. Preserve existing routes, authentication, API contracts and business behavior. Do not copy the prototype's fictional data into production.

## Design foundation

- Authenticated theme overrides live in `src/styles/workspace.css`; the existing public theme remains in `theme.css`.
- Use semantic color tokens, not feature-specific hardcoded palettes. Light, dark and system appearances must work with every state.
- `AppPageContainer` supports standard, wide, reading and full layouts. Use reading measure for educational prose, wide layouts for dense collections, and full width for split workspaces.
- Shared primitives own interaction states. Keep one prominent action per task area, clear accessible names and visible focus.
- Preserve empty, loading, error and ready states; missing data is not zero. Avoid fake metrics.
- Development header exposes Design lab, an authenticated component showcase with fictional examples. It is not an app route or production feature.

## Current implementation

First-pass shell, navigation, layout and overview composition are committed. The design lab covers a subset of primitives, not the full proposed design system. This is not a release-ready implementation.

Next: verify the existing foundation; redesign coding problem library, filters and details; redesign Learning library, overview and focused study; integrate authoring; finish secondary routes. Address learning content and persistence defects separately from appearance changes.

## Verification gates

Run `pnpm check`, `pnpm build`, and the existing deployment smoke tests with the pinned Node/pnpm versions. Restore or replace browser end-to-end coverage. Visually compare the actual application with the approved prototype at 360, 768, 1280, 1440 and 1920px, with both themes and long/empty/error data. Verify keyboard and focus, 200% zoom, contrast, reduced motion, sidebar collapse, mobile drawer, logout, and persisted appearance. Test all existing workflows without changing API semantics.

Do not mark the shell or overview complete until these checks pass. No runtime verification was performed during the initial connector-based implementation.
