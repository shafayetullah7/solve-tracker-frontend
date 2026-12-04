# Phase 0 — Component inventory and interaction rules

Status: baseline established; documentation-only phase.
Scope: Practice frontend on `main`, reviewed 2026-12-04. Phase 0 does **not** replace components, add dependencies, or change runtime behavior.

## Objective and decision

Make control purpose recognizable before aesthetic changes. Prefer semantic HTML and existing Tailwind/theme primitives to new abstraction. A premium interface should use fewer competing action styles, not more decoration. Preserve the intentional theme-cycle control, public navigation, and existing successful accessibility patterns.

## Inventory: existing foundations

| Current primitive / pattern | Source | Present responsibility | Decision |
| --- | --- | --- | --- |
| `Button` with primary, secondary, ghost, danger variants | `src/components/ui/Button.tsx` | In-place operations, submits and confirmations | Keep; refine existing usage rather than introduce a replacement library |
| Link styled with `ui-button` | Sidebar, guide library, dashboard, learning | Navigation presented as CTA | Keep an anchor for navigation, even when styled like a button |
| `Panel` / workspace page header / content state | `src/components/ui/Panel.tsx`, `src/components/app/*` | Sections, headings, empty/error states | Keep; avoid unnecessary nested borders/cards |
| `Badge` and `ProgressBar` | `src/components/ui/*` | Informational state and progress | Keep noninteractive unless they really change state |
| `FormField`, native selects, checkboxes, radio inputs | `src/components/ui/FormField.tsx`, problems/discover/profile | Accessible data entry and filtering | Prefer native form controls over clickable impostors |
| `ConfirmDialog` | `src/components/ui/ConfirmDialog.tsx` | Confirm deliberate actions | Keep; review confirm/cancel prominence in context |
| `AppearanceSelector` | `src/components/ui/AppearanceSelector.tsx` | One-click light/dark/system cycle | Keep icon button and visible hover/focus hint; no dropdown |
| `CreateMenu` `details/summary` | `src/components/app/CreateMenu.tsx` | Multiple create destinations | Keep navigation destinations as anchors, review popup consistency later |
| `GuideOutline` | `src/components/learning/outline/GuideOutline.tsx` | Hierarchy browsing, expansion, selection, progress | Keep distinction between selection button and navigation link |
| Theme/layout tokens | `src/styles/theme.css`, `src/styles/workspace-primitives.css` | Colors, radii, control size, focus treatment, reduced motion | Reuse tokens. Do not hardcode one-off palettes or duplicate primitive CSS |

Inventory is based on repository structure and source inspection of the named components, not a rendered or instrumented every-route usability test.

## Interaction decision table

Decide **behavior first**, then visual prominence:

| User intent | Correct semantics | Preferred presentation | Avoid |
| --- | --- | --- | --- |
| Navigate to another URL, including editor/study/overview | `<a href>` | Text link, nav item, card title, or CTA link | `button` with imperative navigation |
| Submit form or trigger local/server mutation | `<button type="submit/button">` | Primary for page's main action, secondary/ghost for other actions | Anchor with `onClick` and no navigation |
| Choose exactly one local option (e.g. sort) | Radio group or labelled buttons with selection state; use navigation links only if URL navigation | Compact segmented group for 2–4 short choices; select for many/long choices | Bare text buttons without clear active state; fake tab semantics |
| Choose several independent values | Native checkboxes with labels | Checkbox list, including chip-like checkbox labels | `aria-pressed` as a replacement for actual form field where form meaning matters |
| Enable/disable persistent boolean preference | Native checkbox, optionally switch semantics if clearly on/off | Settings row with switch-style visual | Button that looks identical in both states |
| Change between real tab panels | Accessible tablist/tab/tabpanel with roving keyboard behavior, **only** when actually implementing tabs | Tabs | Applying tab roles to ordinary page links |
| Expand/collapse hierarchy or disclosure | Button with `aria-expanded`, or `details/summary` | Chevron disclosure control | Link without destination |
| Open small action menu | Menu trigger button / `details/summary` if interaction is simple and accessible | Overflow trigger with visible label/tooltip; actionable items | Hiding the sole primary action; assuming menu ARIA without keyboard support |
| Reorder or indent selected item | Buttons | Grouped directional toolbar with explicit accessible names, tooltips where helpful | Icon-only mystery actions, drag-only interaction |
| Delete/archive | Button plus confirmation when appropriate | Danger action visually separated; archive lower emphasis | Prominent danger button next to Save/Resume |
| Indicate passive status/progress | Text, badge, progressbar | Quiet label/metric | Button-like chip that cannot be activated |
| Select an item for editing without changing URL | Button or form selection control | Selectable list row with persistent selected state | Plain bordered CTA repeated for every row |
| Navigate previous/next step | Anchor | Distinct step-nav card/row | Mutation-style button |

### Visual hierarchy rules

1. At most **one dominant primary action per local scope** (page header, panel or dialog). A separate dialog can have its own primary.
2. Content-first: card titles/rows navigate; direct actions sit in a restrained footer/toolbar. Keep frequent user actions visible and rare actions contextual.
3. Ghost and text links for tertiary actions. Do not convert every link into a pill.
4. Danger is reserved for destructive intent. Separate delete from move, edit and save. Archive is generally secondary rather than danger.
5. Selected, focused, hovered, disabled, loading and pending states must be distinguishable, including dark mode.
6. Icons support a label; don't replace critical text with unexplained icons. Icon-only actions need accessible labels and a discoverable visible hint (tooltip/adjacent context).
7. Maintain at least the current effective pointer/touch targets; compact visuals must not shrink activation areas unreasonably.
8. Keep existing keyboard semantics, Escape/focus behavior, aria relationships, reduced motion, and proper busy/disabled semantics.
9. All new styles consume existing theme variables; do not introduce a new component framework, popover dependency, or alternate theme namespace.
10. Don't use component changes to modify backend API calls, data consistency, route names, authorization, import JSON format, or learning behavior.

## Route-by-route migration candidates

Priority: P1 = strongest impact, P2 = worthwhile consistency, P3 = optional polish. These are **recommendations**, not confirmed bugs.

| Priority | Surface | Evidence | Planned change for later phase |
| --- | --- | --- | --- |
| P1 | Guide block editor | `src/components/learning/editor/NodeContentEditor.tsx`: repeated `+ text/code/callout/math/diagram/activity/checklist/link/problem`, plus image and assessment | Consolidate insertion affordance into grouped picker. Keep shortcuts discoverable, retain full block support, no Markdown-import resurrection |
| P1 | Reading format toolbar | `src/components/learning/editor/ReadingFormatToolbar.tsx`: seven text buttons | Compact grouped formatting toolbar, accessible labels, focus/selection preservation |
| P1 | Curriculum structure | `src/components/learning/structure/GuideStructureWorkspace.tsx`: Move up/down, Indent/Outdent, Add child, Save title, Study/Edit and Delete subtree all adjacent | Group hierarchy moves, keep Save title obvious, navigate via links, separate destructive actions |
| P1 | Assessment authoring | `src/components/learning/assessment/AssessmentAuthorWorkspace.tsx`: question rows presented as buttons and question kinds as `+ kind` buttons | Selected question list + simple add-question picker, compact move/remove actions and clear Save/Publish separation |
| P2 | Guide library | `src/components/learning/guides/GuideLibraryWorkspace.tsx`: Resume, Overview, Archive all in card footer | Highlight Resume, use linked title for Overview, move rare lifecycle action to contextual disclosure where discoverable |
| P2 | Problem browse toolbar | `src/components/problems/ProblemBrowseToolbar.tsx`: status/platform selectors, advanced toggle, sort/order/page-size controls, topic checkboxes | Distinguish quick filtering, advanced filters and sort; preserve URL-driven filtering and native fields |
| P2 | Topic sort | `src/components/topics/TopicSortNav.tsx`: three text buttons separated by dots, using `aria-current` | Segmented single-choice sort with explicit checked/pressed state; do not apply true tab role unless tab behavior exists |
| P2 | Problem rows | `src/components/problems/ProblemLibraryRow.tsx`: Open link, completion button, `details` More with Edit/Delete | Keep semantics; visually distinguish external Open, completion state change and More; check menu positioning |
| P2 | Topics management | `src/components/topics/TopicsManageList.tsx`: Rename/Delete text buttons per row | Reduce repetitive action weight, separate destructive actions; keep keyboard discoverability |
| P2 | Dashboard toolbar | `src/components/dashboard/DashboardToolbar.tsx`: several pill-style navigation links plus Re-fetch | Group contextual browse links and refresh distinctly; do not promote every link |
| P2 | Discover onboarding | `src/components/discover/DiscoverOnboardingSheet.tsx`: goal choices rendered as buttons while visibility uses radios | Consider labelled radio-card goal choices for one-choice form semantics; retain existing visibility radios |
| P3 | Study reader | `src/components/learning/study/StudyShell.tsx`: outline toggles, study/edit navigation and completion | Distinguish mode/context, disclosure, mutation and step navigation; keep text labels where clarity helps |
| P3 | Profile and account | `src/components/profile/ProfilePracticeVisibilityPanel.tsx`, `ProfileAccountPanel.tsx` | Settings rows for preferences; preserve visible confirmation for account deletion |
| P3 | Public navigation and landing | `src/App.tsx`, `src/components/landing/*` | Consistency-only follow-up; retain functioning auth links, CTA clarity and theme cycle |
| Keep | Sidebar, theme toggle, checklists and progress | `AppSidebar.tsx`, `AppearanceSelector.tsx`, `ChecklistProgressBlock.tsx`, `ProgressBar.tsx` | Already fit their purpose; no aesthetic rewrite |

## Phase 1 implementation boundary

Refine shared usage conventions **before** changing individual product workflows. Prefer reusing `Button`, native `button`, anchors and existing classes. Add a shared component only where at least two real callers require the same semantics and keyboard behavior. Candidate reusable patterns: icon action, compact toolbar group, segmented single-choice control, simple action disclosure. Do **not** build a speculative generic menu system, tab framework, icon library, or all-in-one polymorphic button.

## Verification and acceptance criteria

- [x] Identify existing primitives and semantic ownership.
- [x] Define control selection, priority and interaction rules.
- [x] Map concrete migration candidates across major product areas.
- [x] Separate high-value changes from patterns to preserve.
- [x] Set no-new-framework and no-scope-creep constraints.
- [ ] Phase 1+: implement with targeted tests of changed interactions and existing typecheck/lint/build/unit checks.
- [ ] Phase 1+: manual keyboard, narrow-screen and light/dark smoke review when feasible.
- [ ] Phase 1+: inspect final rendered UI; source review alone cannot certify visual quality.

No Playwright work is required or planned by this Phase 0 baseline.
