# Phase 5 — Final polish, accessibility and regression verification

Branch: `design/phase-5-final-polish` (stacked on Phases 0–4). 
Scope: targeted visual correctness and final readiness; do not broaden into component/architecture rewrites.

## Implemented fixes

- The shared curriculum outline previously reserved 6–8rem at the end of a row for
  a string such as `0/4 required`. In narrow outlines, this forced otherwise short
  step titles to wrap aggressively. The compact visual counter now uses `0/4`
  with a smaller width; the existing `aria-label` still announces
  `0 of 4 required steps completed` and the progressbar keeps its accessible
  label and numeric range. A regression test checks those semantics.
- Screenshot collection now includes **320px** screens in addition to 390px
  and 1440px, all in both light and dark themes.
- Authenticated screenshot capture records workspace inner scroll dimensions
  and includes additional scrolled dashboard and guide-editor snapshots where
  the internal main content area is scrollable. This closes a known blind spot:
  a normal `fullPage` screenshot does *not* capture below internal scrollports.

## Final acceptance criteria

- [x] Focused outline typography improvement without changing tree behavior.
- [x] Accessible progress remains present and has a regression test.
- [x] Public and authenticated screenshot matrix includes narrow screens.
- [x] Internal main scrolling surfaces have explicit scrolled snapshots.
- [ ] At final branch tip, run typecheck, lint, unit tests and production build.
- [ ] At final branch tip, run disposable PostgreSQL browser acceptance.
- [ ] At final branch tip, run public landing/appearance/keyboard acceptance.
- [ ] Inspect representative screenshots at 320px, 390px and 1440px, in light
      and dark. Compare with Phase 0 by matching viewport and data state.
- [ ] Verify nested scroll, dialog and drawer focus behavior in a real browser;
      manual observations must not be reported as automatically verified.
- [ ] Confirm final branch is ahead of `main` with no divergent commits and
      no unintended changes to security, data access or runtime dependencies.

## Guardrails

Do not merge on behalf of the user. No new dependencies, decorative animation,
component framework, API changes or unnecessary refactor. A green automated test
suite does not replace visual judgment; all screenshots are from disposable test
fixtures and can contain development-only elements.
