# Phase 2 — Study guides and assessments: semantic UI refinement

Base: `design/component-semantics-phase-1`. No backend or import-format changes. This phase aims to reduce visual competition in learning authoring.

## Implemented

1. **Reading formatting** — `ReadingFormatToolbar.tsx` now presents compact grouped native controls with recognizable typographic symbols, accessible action names, title hints and visible focus. Commands and selection-preserving mouse behavior remain unchanged.
2. **Guide block insertion** — `NodeContentEditor.tsx` now groups the existing supported content types behind one native `details/summary` "Add block" control. The original block type actions and restrictions are retained. Existing assessment attachment and image upload controls remain separate because they need prerequisite selection or upload. Choosing a block closes the disclosure and restores focus to its trigger; Escape closes the disclosure.
3. **Curriculum editing** — `GuideStructureWorkspace.tsx` visually groups move/indent/outdent controls, retains explicit text along with directional cues, keeps title saving prominent, and separates subtree deletion from ordinary editing actions. Study and content destinations remain native links; the existing confirmation and unsaved-title protection are unchanged.
4. **Assessment authoring** — `AssessmentAuthorWorkspace.tsx` now renders persistently selected question-list rows (`aria-pressed`), condenses question-type insertion to a disclosure, groups reorder controls and separates question removal. Draft save/reload actions are visually separated from passing-score/feedback publishing settings. API calls, publish-safety guards and question mutation logic are unchanged.
5. **Targeted tests** — Added toolbar tests and question-selection assertions, updated legacy editor tests to open the block picker before selecting a block, and adjusted the existing removal-label assertion.

## Boundaries and follow-ups

- No drag-and-drop, icon-library dependency, polymorphic button abstraction, Markdown importer, or changes to study-guide JSON.
- No change to server persistence, retries, draft safety, assessment revision semantics, or authorization.
- Future visual refinement can address complex per-block action toolbars after verifying the editor's actual mobile density. Avoid inventing menus to hide frequently used actions.
- Some picker items retain their original `+ type` labels for consistency and continuity with existing authoring tests.

## Verification

- [x] All updates committed to a branch stacked directly on Phase 1.
- [x] Source reviewed for preserved command targets, controls, links, and confirmation flows.
- [x] Unit test cases added/updated for changed semantics and block insertion.
- [ ] TypeScript, lint, Vitest and production build are **not verified**. The container cannot resolve github.com to retrieve the repository/dependencies. Run existing `pnpm typecheck`, `pnpm lint`, `pnpm exec vitest run`, and `pnpm build` before merging.
- [ ] Inspect narrow-screen layouts, keyboard navigation, focus restoration and both themes in a real browser before merge.

**No Playwright** was added or executed.
