# Phase 0 — Premium UI visual baseline and findings

Date: 2026-12-04  
Repository: `solve-tracker-frontend`  
Baseline branch: `design/phase-0-visual-baseline` from `main`  
Scope: visual QA and evidence only. **No product UI or theme changes in Phase 0.**

## Evidence status and reproducibility

The source-level review is complete. A repeatable Chromium screenshot collector and a branch-scoped
GitHub Actions workflow were added in Phase 0. **Do not describe screenshots as inspected
until the generated images are actually viewed.**

The public screenshot matrix can run without a backend. It captures the landing, login and
registration screens at 390x844 (mobile) and 1440x900 (desktop), in both light and dark
modes (12 captures). The workflow uploads a `phase-0-public-visual-baseline` artifact
with PNG files and `manifest.json`, including viewport overflow and browser errors.

Authenticated screenshots are intentionally not faked. Provide a **disposable**
Playwright storage state to `VISUAL_STORAGE_STATE`, plus running compatible frontend
and backend services. The same collector then includes dashboard, learning guide library,
problem library, topics and profile (20 additional captures; 32 overall).
Never commit `VISUAL_STORAGE_STATE` or screenshots containing personal data.
Auth routes requiring representative guide/editor fixtures, a selected study guide,
assessment flow, or modal state still need a targeted manual capture; they are not
automatically reached by generic route screenshots.

### Run local capture

1. Run the frontend (and backend for authenticated content) at the expected origin.
2. Install isolated Playwright; no application dependency changes:
   `npm install --prefix /tmp/practice-visual --no-save playwright@1.65.1`
   and `node /tmp/practice-visual/node_modules/playwright/cli.js install chromium`.
3. Run:

```bash
PLAYWRIGHT_MODULE=/tmp/practice-visual/node_modules/playwright/index.mjs \
VISUAL_BASE_URL=http://127.0.0.1:3001 \
node scripts/capture-visual-baseline.mjs
```

For authenticated screenshots, pass `VISUAL_STORAGE_STATE=/absolute/path/to/disposable-state.json`.
The collector saves PNGs and an inspectable JSON manifest under
`artifacts/visual-baseline/` by default. Do not commit these files.
Review images manually at 100% zoom. The script checks overflow and uncaught browser
errors, but **does not claim to measure aesthetic quality**.

### Manual review matrix

| Surface | Variants | Focus |
| --- | --- | --- |
| Public landing | mobile/desktop, light/dark, signed out | hero hierarchy, preview composition, feature grid, CTA priority |
| Registration/login | mobile/desktop, light/dark | field layout, validation spacing, action hierarchy |
| Workspace dashboard | mobile/desktop, light/dark, representative data | stat hierarchy, resume action, queue density, chart and navigation |
| Problem library | mobile/desktop, light/dark, empty/populated | row hierarchy, chips, three action affordances, overflow |
| Guide library | mobile/desktop, light/dark, empty/populated | progress, titles, actions, card density |
| Study and guide authoring | desktop/mobile, light/dark, small/large outlines | reader width, focus, pane boundaries, keyboard navigation |
| Profile and settings | desktop/mobile, light/dark, dialogs open | field spacing, emphasis, action state, dialogs |
| Global navigation | desktop/mobile, light/dark, sidebar expanded/collapsed | alignment, selected items, icon labels, hover/focus |
| System states | all key layouts | loading, error, empty, long labels and toasts |

Use a fixed dataset and identical viewport widths between before/after captures.
Inspect on both light and dark backgrounds. No visual-regression percentage threshold
is established until artifacts have been reviewed and a comparison method selected.

## Existing system inventory — confirmed from source

- Tailwind CSS v4 tokens in `src/styles/theme.css`:
  system-font sans/mono, colors `canvas/surface/surface-muted/ink/muted/line/brand`,
  accents for success/warning/danger, `radius-control: 0.5rem`,
  `radius-panel: 0.75rem`, restrained `shadow-panel`.
- Dark mode uses `data-theme="dark"` with a corresponding palette. A separate
  preference `light | dark | system` is persisted by `ThemeProvider`.
  The document already loads `/appearance-init.js` early; avoid introducing
  another theme initialization solution without proven need.
- Shared controls: `Button`, `Badge`, `Panel`, `FormField`,
  `ProgressBar`, `LoadingPlaceholder`, `AppearanceSelector`.
- Authenticated shell: `AppShell`, `AppSidebar`, `WorkspacePageHeader`,
  `AppPageContainer`. Standard/wide/reading/full layout widths already exist.
- Main component surfaces: `LandingHero`, `LandingFeatures`,
  `LandingLibraryPreview`, `DashboardStatsStrip`,
  `DashboardContinueLearningSection`, `DashboardQueueColumn`,
  `DashboardProblemPreviewRow`, `ProblemLibraryRow`,
  `DashboardActivityChart`.
- Motion and focus are already addressed in some shared primitives. Retain
  keyboard focus visibility and reduced-motion behavior.
- Existing `scripts/verify-landing-browser.mjs` captures select anonymous landing
  screenshots, but parts of that test still expect the **old Appearance combobox**;
  treat it as stale coverage until adjusted. The Phase 0 collector is independent.

## Public screenshots inspected — first-pass findings

Artifact from [GitHub Actions run 47269436724](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/47269436724)
(`phase-0-public-visual-baseline`; 12 PNGs + JSON manifest).

- **Capture integrity:** 12/12 captures succeeded (landing/login/register x
  mobile/desktop x light/dark), with HTTP 200, no uncaught page errors,
  no document-level horizontal overflow, and the expected effective theme.
- **Public screenshot stabilization:** the first run lacked a backend and
  displayed a session-retry message in the landing hero. The collector now
  supplies a deterministic anonymous session in public-only mode; the
  **corrected capture** shows the normal Register and Sign in actions.
  This was an instrumentation correction, not a product bug.
- **Landing hero:** functional hierarchy and CTA prominence are clear, but the
  desktop headline could be more visually distinctive relative to its
  generous whitespace; examine in Phase 4 rather than enlarging globally.
- **Feature grid:** each card has both an accent top rule and a rounded
  border; screenshot confirms that repetitive double framing across
  four cards. Candidate for Phase 4 simplification.
- **Landing page density:** repeated separated card groups and horizontal
  rules are visually consistent but a little uniform. More differentiated
  section rhythm may improve hierarchy without adding decorations.
- **Mobile:** layout stays within 390px viewport and stacks cleanly;
  the long vertically stacked feature/benefit sections merit review for
  pacing and repeated card treatment. No screenshot evidence of overflow.
- **Dark palette:** background/surface distinction is legible in public
  screenshots and the green brand accent is restrained. Keep existing
  contrast semantics when adjusting borders.
- **Login and registration:** centered forms are legible, restrained and
  consistent across themes. Lower priority for redesign than the landing
  page or dashboard.

These are **visual-review judgments**, not automated defects.

## Authenticated screenshots inspected — disposable browser baseline

[GitHub Actions run 47269679685](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/47269679685)
completed all three jobs successfully (frontend checks, live API integration,
and disposable PostgreSQL / Chrome user journeys). Its
`learning-browser-acceptance-47269679685` artifact includes 32 screenshots
from real authenticated test sessions: dashboard, guide library, guide details,
problem library, topics, profile, study reader and guide editor at mobile/desktop
and light/dark settings.

- **Capture integrity:** 32/32 authenticated images generated, correct theme
  and no captured page errors or document-level horizontal overflow.
- **Workspace dashboard:** the learning and practicing columns are structurally
  clear; when onboarding notices are visible, the temporary-handle banner
  and welcome card occupy much of the first viewport, particularly on mobile.
  Review a **returning-user state** with notices dismissed before changing
  dashboard spacing. This is not by itself a bug.
- **Guide editor/study outline:** a longer step title such as
  `Borrowing and ownership` wraps into very short fragments in the
  desktop outline when status/progress metadata shares the same row.
  This is a confirmed visual-compression issue worth prioritizing in
  the study/authoring polish pass; preserve tree identity, semantics and keyboard control.
- **Editor mobile:** the large heading, status, Save/Preview actions and
  insertion controls fill most of the initial viewport. Functional
  but visually dense; review action grouping and progressive disclosure,
  not wholesale hiding of authoring features.
- **Study reader:** main reading content has comfortable width and clear
  typographic hierarchy; hierarchy/status chips and the separate practice
  panel introduce additional lines of metadata. Evaluate reductions carefully
  against learning-state clarity.
- **Sidebar and header:** collapsed sidebar and content context header
  remain consistent across reader and editor. Tooltip/focus/open-menu
  states still need manual interaction-state visual verification.
- **Test-environment caveat:** a `Design lab` header action appears in
  the dashboard screenshot. This workflow builds with `NODE_ENV=test`;
  the component gates the action with `import.meta.env.DEV`.
  Do **not** infer that it appears in the deployed production build
  from this screenshot alone.
- **Nested scrolling limitation:** authenticated captures use the viewport
  and `fullPage`, but `.workspace-main` is an internal scroll container;
  therefore the screenshots document the *initial visible viewport*, not
  the entire scrolled dashboard/editor. Review lower content manually or
  collect additional scrolled captures before claiming full-page visual coverage.

These are source- and screenshot-grounded findings; no code styling was changed.


## Source-confirmed findings (prioritized, *not* visually verified)

| ID | Priority | Location / evidence | Issue or opportunity | Phase |
| --- | --- | --- | --- | --- |
| V01 | P1 | `LandingFeatures.tsx`: accent border on `article` plus bordered inner card | Double framing adds visual weight. Compare simple single-surface treatment | 4 |
| V02 | P1 | `DashboardQueueColumn.tsx` and `DashboardProblemPreviewRow.tsx`: bordered panel around individually bordered rows | Competing nested surfaces; reduce redundant per-row frames without reducing clarity | 3 |
| V03 | P1 | `DashboardStatsStrip.tsx`: three identically sized stats and multiple dividers | Clarify number/label/supporting-copy hierarchy and scanning order | 3 |
| V04 | P1 | `DashboardContinueLearningSection.tsx`: prominent guide card plus separate secondary guide container and CTA | Make Resume the obvious primary action; consolidate spacing / supporting metadata | 3 |
| V05 | P1 | `DashboardToolbar.tsx`: `text-foreground` while theme defines semantic `text-ink` | Verify generated CSS / contrast; potential unused Tailwind utility | 1 |
| V06 | P2 | `LandingHero.tsx`, `LandingSectionHeader.tsx`: hero and section typography share constrained token ladder | Consider clearer headline / section hierarchy, not a new font dependency | 4 |
| V07 | P2 | `src/styles/theme.css`, `workspace.css`, `workspace-primitives.css` | Global vs workspace-specific control styles overlap; normalize conflicts narrowly | 1 |
| V08 | P2 | `AppSidebar.tsx`: collapsed/expanded links, group labels, active styling | Review icon and label alignment, density and active state in both modes | 2 |
| V09 | P2 | `DashboardActivityChart.tsx`: title attributes only for chart bar detail | Improve consistent accessible value presentation, avoid hover-only information | 3 |
| V10 | P2 | `ProblemLibraryRow.tsx`: completion button, Open link, More actions, chips | Tune secondary action prominence and mobile row wrapping | 3 |
| V11 | P2 | `LandingLibraryPreview.tsx`: multiple nested bordered sections and many badges | Improve hierarchy of simulated guide vs problem list; reduce decorative density | 4 |
| V12 | P3 | `RouteLoadingScreen.tsx`: oversized low-opacity brand mark | Compare to content skeletons for short/long loading, no gratuitous animation | 4 |
| V13 | P3 | `AppearanceSelector.tsx`: borderless cycling button with current-mode tooltip | Preserve new behavior; verify tooltip in narrow and clipped headers | 2 |
| V14 | P2 | `scripts/verify-landing-browser.mjs`: expects `combobox` for Appearance | Test harness drift after icon-toggle change; update separately in verification work | 5 |

Priority: P1 = highest expected user-facing effect or possible correctness/contrast
problem; P2 = meaningful refinement; P3 = optional only if visually supported.
These are opportunities derived from code, **not confirmed screenshot defects**.
No severity implies that a feature is broken.

## Design guardrails for Phases 1–5

- Reuse semantic tokens and existing components; no broad token rename.
- Reduce border *redundancy*, not borders needed for affordance or accessibility.
- Keep dense authoring/study screens functional and legible; avoid making
  every surface resemble a marketing card.
- Avoid gratuitous gradients, glass blur, hover transforms, animation libraries,
  additional UI frameworks, or font downloads.
- Preserve dark mode, System setting, focus visibility, reduced motion and
  44px-class minimum targets on primary mobile controls.
- Visual changes must not alter data contracts, SSR behavior, routing or
  security semantics.

## Phase 0 exit status

- [x] Source component, route and token inventory
- [x] Prioritized source-based visual findings with file locations
- [x] Reproducible public / optional authenticated screenshot matrix
- [x] Branch-scoped public capture workflow with downloadable artifacts
- [x] Inspect actual public screenshots and record visual findings
- [x] Inspect initial-viewport authenticated dashboard, library, guide reader/editor, profile
      screenshots using seeded disposable account
- [x] Establish repeatable before/after viewport/theme matrix and priority findings
- [ ] Inspect nested-scroll lower content, modal interaction states and returning-user fixture

**Phase 0 core baseline is captured and reviewed (44 images total).**
Detailed review of nested-scroll and interaction states remains follow-up
work; these limitations should be carried into Phases 2–5 rather than
blocking targeted design-system refinement.
