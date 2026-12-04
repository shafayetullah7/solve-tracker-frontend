# Phase 5 — Component semantics consistency and regression review

Base: `design/component-semantics-phase-4`. This is a cumulative source-level review of the component selection work from Phases 0–4, with focused corrections; it is **not** a claim that visual or runtime acceptance has passed.

## Findings and corrections

1. **Formatting toolbar touch targets:** The seven compact reading-format actions introduced in Phase 2 used `min-h-10 min-w-10` (40px). Raised both to `min-h-11 min-w-11` (44px), aligning with the shared icon control and documented touch target.
2. **Report form IDs:** The Phase 4 people safety disclosure introduced fixed IDs for its panel and textarea. This can duplicate IDs if more than one instance renders. The component now uses `createUniqueId()`, with correctly matched `aria-controls`, label `for`, and textarea `id`.
3. **Deletion menu focus:** In Phase 3, clicking Delete closed a `details` menu before invoking the existing deletion confirmation. Focus could be left in the closed menu. Problem and topic rows now restore focus to their summary trigger before invoking the original callbacks.
4. **Regression tests:** Added assertions for multiple independent report instances, unique label/controls, and focus restoration on problem/topic deletion. Existing non-Playwright component cases remain in place.

## Cumulative review scope

- **Semantics:** Navigation targets remain anchors; local changes stay native buttons; sort uses a selected-state button group; form choices use radio/checkbox inputs; overflow and insert pickers use disclosure elements; no false tab roles.
- **Action hierarchy:** Publishing distinct from draft save; deletion distinct from reorder; profile preview/copy actions distinct from save; dashboard navigation distinct from refresh; account deletion remains inside a danger section.
- **Theme and layout:** No new theme tokens or external UI library. Class names use the existing Tailwind theme colors, focus outlines and reduced-motion patterns. Rendered appearance, contrast and touch interaction remain pending manual verification.
- **Safety/behavior:** No backend API, JSON import, data model, authorization or mutation protocol changes in this component refinement sequence.
- **Scope discipline:** Did not introduce a generic dropdown framework, drag-and-drop, new icon package, broad UI rewrites or Playwright.

## Verification evidence

| Check | Result | Evidence / limitation |
| --- | --- | --- |
| Phase 5 committed branch vs Phase 4 | Source diff available | GitHub compare |
| All cumulative changes vs `main` | Branch ahead, no divergent `main` commits at time of comparison | GitHub compare; check again before merge |
| Focus/report regressions | Tests authored and committed | Tests have **not** been executed |
| GitHub Actions / status checks for Phase 5 | No workflow runs or commit status returned at time inspected | Does not constitute a passing build |
| Local Node toolchain run | Blocked | This runtime cannot resolve github.com to clone the repository; requested Node version >=26.13.1 is also not installed in that runtime |
| Playwright | Intentionally not run | Per user instruction |
| Manual keyboard, mobile and light/dark visual review | Pending | Must not be marked complete from source inspection |

## Merge gate

Run on a local checkout with the repository's `node >=26.13.1` and `pnpm`:

```bash
git fetch origin
git switch design/component-semantics-phase-5
pnpm install --frozen-lockfile
pnpm check
pnpm build
```

Then manually check: reading-format buttons; Add block and Add question open/close and focus; curriculum and question selection; problem/topic More menus and confirmation return focus; Discover radio choices; profile Save and public actions; report form labels in multiple instances; narrow and wide layouts in light and dark.

Do not merge until checks complete and failures are resolved. Phase 5 makes the source ready for that verification, **not** release-ready by assertion.
