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


## Assessment workspace implementation pass

- Learner workspace: question navigation, explicit save and save-before-navigation, saved-answer progress, decimal conversion to/from the integer hundredths API contract, review confirmation, server-authoritative results, retake and submitted-answer review.
- Retain unsaved responses on errors. Use stable operation IDs for answer and submission retries; attempt to retrieve the finalized result after an ambiguous submit failure.
- Do not infer per-question correctness, explanations, best score, or timer state from the aggregate attempt response. The learner API does not currently return those fields.
- Assessment authoring is still pending. The backend provides create/list/get/append-question/publish endpoints, but not question update/delete/reorder endpoints. Review the strict-object intersection in the add-question controller schema (question payload and operationId) and exercise it in an integration test before building an authoring flow against it.
- New assessment component tests are committed but not executed. Browser inspection, server integration, accessibility and all accumulated redesign regression checks remain release blockers.


## Import and portability implementation pass

- Source entry supports pasted text and local Markdown/JSON/text files. JSON syntax is checked locally before server validation.
- Review is bound to the exact source and format, expires with the server preview, shows the returned curriculum hierarchy and warnings, and blocks malformed or empty previews. Unchanged previews are reused.
- Confirmation uses a stable operation ID. A failed commit response is treated as uncertain: the user is directed to check the library before starting another import.
- Guide overview exposes duplication and named JSON/Markdown downloads, with explicit portability warnings.
- Backend limitations remain: two active previews per owner with one-hour TTL and no cancellation endpoint; Markdown import discards body content and may interpret headings inside fenced code; portable v1 excludes assessment blocks; Markdown is not a lossless round trip; replay after a consumed import preview may return 404. These are functional work items, not solved by the UI redesign.
- Unit tests cover exact preview matching, expiry and hierarchy validation; execution and browser/integration verification remain pending.


## Secondary authenticated interfaces

- Profile and settings: grouped identity, privacy, background and security sections, responsive section navigation, retry action, removal of misleading design-preview status, separate destructive account controls.
- Discovery: wide layout, consistent heading hierarchy, visible horizontal scroll affordances, empty and retry states, stale-response guards on the For You page, removal of nested container in peer comparison.
- Problem creation/editing and guide creation: focused form layouts, clear action grouping, guide import entry, return-to-study cancellation for linked problems.
- Standalone curriculum management: wider layout, preserved component identity during refresh, selection without refetching the entire tree, disabled unavailable move operations and retry feedback.
- Next gate: run full typecheck/lint/unit tests and production build before more visual implementation. Audit the complete authenticated route inventory, including discovery subroutes and public/shared components in authenticated context, in both themes. Confirm section anchors, dialogs, responsive navigation, focus, persistence, API compatibility and actual prototype fidelity. Remaining secondary routes and dialogs have not all been individually redesigned. Assessment authoring and rich content functionality remain separate scope. No runtime checks executed in this pass.


## Initial verification pass

Source review found and corrected over-escaped assessment decimal validation, development design-lab access that could unmount an active editing session, dark overlay contrast and dialog sizing, reduced-motion gaps, and content save verification that previously rejected backend-normalized text, code and problem blocks. Save verification now compares normalized submitted content to ordered server blocks; normalization must be kept aligned with the backend. A concurrent author writing exactly identical content cannot be distinguished by content comparison alone. Full integration verification is still necessary.

The local agent runtime cannot clone the repository (DNS failure), has Node 22 rather than the pinned Node 26.13.1, and lacks pnpm. No full build or Vitest result is claimed. A standalone check of the corrected decimal regex accepted representative valid decimals and rejected invalid strings.

Use `node scripts/verify-workspace-redesign.mjs` locally after nvm use, or inspect the branch-only Workspace redesign QA workflow. Workflow run results have not been confirmed. Do not merge or deploy until static checks, unit tests, production build, SSR smoke tests, authenticated browser tests, and visual comparison with the approved prototype are complete.


## Phase 8.1 — Shared design system refinement

- Retain the approved neutral-first Editorial + Precision direction and existing teal identity. No new font or runtime dependencies.
- Separate low-emphasis structural dividers from interactive boundaries. Light control edge #818b97 and dark control edge #697583 provide 3.46:1 and 3.65:1 against their respective surface colors. Focus tokens use the primary brand contrast (6.84:1 light and 9.97:1 dark against the surface).
- Static WCAG contrast calculations: body text on surface 17.10:1 light / 14.96:1 dark; muted text on tested canvas/muted surfaces 5.08:1 light / 6.17:1 dark; primary button text 6.84:1 light / 8.68:1 dark; success, warning and danger text on corresponding soft surfaces all exceed 6:1. These are exact token-pair calculations, not an accessibility audit of rendered pages.
- Workspace tokens apply consistently to the authenticated document, including portalled dialogs. Public pages retain their existing token defaults when the shell is absent.
- Centralize buttons, fields, badges, panel elevation, progress transitions and feedback styling in workspace-primitives.css. Retain existing component APIs, form behavior and live-region semantics. Add dialog description association and coarse-pointer touch sizing.
- Design lab demonstrates selected, busy, disabled, invalid, empty, error, status and dialog states using actual shared primitives.
- Node-dependent checks and browser verification are deliberately deferred at the user's request. No claim of full WCAG compliance, successful build, or visual acceptance. Next: Phase 8.2 shell/navigation polish.


## Phase 8.2 — Shell and navigation polish

- Consolidate the mobile brand/menu and appearance bars into one contextual header. Route-derived labels distinguish study, authoring, assessment, import and management modes without requiring additional API requests.
- Group navigation into Workspace, Explore and Account; retain existing feature flags, route links and the quick add-problem action. Move Create near the top and give the account identity a fallback initial rather than assuming an avatar exists.
- Use native details/summary disclosure for Create and ordinary navigation links rather than menu roles without arrow-key support. The disclosure is in flow to avoid clipping within the scrollable rail; it closes on navigation or Escape.
- Add selected navigation styling, focusable background isolation while the mobile drawer is open, close-on-desktop-resize behavior, safe-area spacing, and focus traversal that skips closed disclosure contents.
- Focused learning routes still temporarily compact navigation without changing the saved normal preference.
- Add regression coverage for context resolution, preference isolation, native disclosure and drawer keyboard traversal. Tests have not been executed. Runtime and browser verification remain deferred; confirm mobile focus behavior, CSS cascade, short-height sidebar scrolling, and actual visual fidelity during final QA.
- Next: Phase 8.3 product-wide visual consistency.


## Phase 8.3 — Product-wide visual consistency

- Introduce WorkspacePageHeader for page-level title, eyebrow, description, metadata and action hierarchy. Adopt it in Overview, Study guides, Problems, Topics, Discovery and Profile.
- Introduce WorkspaceContentState for empty and failure states with caller-owned recovery actions, optional illustration slot and inset treatment for existing panels. Empty collections are not errors. Adopt it in Problems, Topics, guide library, dashboard learning and Discovery.
- Standardize collection pagination layout, responsive action wrapping, reading width for descriptions, and restrained semantic hierarchy. Keep focused study, assessment, authoring and detailed form layouts specialized rather than forcing all routes into a generic page template.
- Add component tests for accessible page headings, ordinary empty states, error announcements and retry interactions. No dependencies or backend changes.
- This is a source-level consolidation of primary authenticated surfaces, not an exhaustive visual audit of every secondary route. Node-dependent checks and browser inspection remain deferred. Next: Phase 8.4 learning workspace refinement.


## Phase 8.4 — Learning workspace refinement

- Add opt-in local curriculum title search to the guide overview, study reader and integrated authoring outline. Preserve matching ancestors, expand matching paths, report match counts and restore the prior expansion state on clearing search. Search is local to the loaded outline, not full-text content search, and resets on guide changes or component remount.
- Guide overview distinguishes a saved resume point from a suggested step and highlights that step in the curriculum. Fix missing guide-path import and boolean pending guard for Markdown export.
- Reader offers standard and large text preferences persisted locally when storage permits. Keep prose measure bounded, improve narrow-screen action wrapping, add code line-wrap control and external resource hostname and new-tab hint.
- Authoring uses numbered blocks, semantic save-state styling, shared fields, bounded text and code inputs and block/checklist count limits matching current backend limits. Preserve the draft preview and save/conflict mechanisms. No rich text editor or assessment authoring is introduced.
- Add outline search regression tests. Node-dependent verification and browser rendering remain deferred. Check search behavior with large/deep real curricula, focus retention, actual CSS precedence, persisted text preference, and save behavior in final QA.
- Next: Phase 8.5 responsive and dark-mode refinement.


## Phase 8.5 — Responsive and dark-mode refinement

- Establish the main scroll region as a named inline-size container. Study and authoring enter their two-column layouts when the actual content area reaches 64rem; authoring uses a third inspector column at 88rem; assessment uses a navigator column at 56rem. These thresholds are relative to available workspace width, not viewport width, and therefore respond to global sidebar expansion as well as screen resizing.
- Problem filters use their own container widths (24rem and 52rem); problem rows use their own 46rem threshold. Guide cards use a 21rem preferred minimum and fit smaller containers. Overview learning/activity columns split at 66rem of workspace width. Keep action disclosures in flow to prevent clipping and overlay stacking problems.
- Wrap long guide/problem titles and discovery card actions; remove nested button/link interactions from Discovery cards; allow code regions and mobile outline/inspector panels to scroll. Collapse sticky behavior in short landscape viewports. Preserve explicit mobile navigation and user appearance preferences.
- Apply theme-aware platform icon fill inside the authenticated workspace, retaining public brand colors. Use semantic activity-chart fill colors #818b97 (light) and #9ca6b3 (dark). Static contrast against the corresponding surface is 3.46:1 and 6.94:1. Ensure modal backdrops stay neutral black in both themes and cap dialog height/width.
- No runtime or dependency changes. Container queries require modern browser support. These are source-level changes, not verified rendered layouts. Before release, inspect 320/360/390/768/1024/1280/1440/1920px, short landscape and 200% zoom, both sidebar states and all appearance preferences; verify actual overflow, dialog reachability, keyboard focus, chart contrast and dense curricula. Include public/shared components in the regression pass.
- Next: Phase 8.6 accessibility and interaction polish. Node-dependent and browser verification remain deferred.


## Phase 8.6 — Accessibility and interaction polish

- Add a keyboard-visible skip link to the authenticated main region, focus main after pathname transitions (without overriding hash navigation), and improve drawer focus fallback and disabled-control filtering.
- Confirmation dialogs use unique generated title IDs where no explicit ID is supplied, describe their content, initially focus the safe cancel action, and avoid duplicate cancellation on controlled close. Profile editor dialogs associate descriptions and avoid the same duplicate-close behavior.
- Use ordinary links with aria-current for URL-driven guide library filters, and contextual accessible names for repeated problem actions.
- Discovery search now guards stale asynchronous responses, supports arrow-key navigation, explicit active-option selection, Escape dismissal and pointer selection, and distinguishes searching, empty results and failure with retry. Add visible active-option styling and screen-reader announcements.
- Add forced-colors indicators and focus styling without changing the approved palette. Update component tests and add Discovery search regression tests.
- Source-level implementation only: all accumulated changes still need full TypeScript, lint, Vitest, production build and browser verification. In particular, verify unique ID support against the pinned Solid 2 runtime, modal initial/return focus, route transitions, search pointer/touch and keyboard behavior, zoom, forced colors and screen-reader behavior. Do not claim WCAG compliance based on source changes alone.

## Handoff to Phase 9 and 10

All planned Phase 8 implementation passes are committed. The redesign is not ready to merge or release until verification succeeds. Use the existing branch QA workflow or local runner (Node 26.13.1 and pnpm 12.18.0), then test the deployed-mode SSR smoke checks and authenticated screens against a compatible test backend. Fix failures before final visual acceptance. Keep assessment authoring, richer content types and lossless portability as separately scoped functional work.
