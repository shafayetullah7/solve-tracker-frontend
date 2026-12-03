# Phase 4 — Curriculum rendering and bundle delivery review

## Evidence and scope

The Phase 0 disposable Chrome baseline measured balanced curricula of 20/100/500 nodes. Expanding 500 nodes produced approximately 5,646 DOM elements and took a median **104.7 ms** from synthetic click until two animation frames on unthrottled CI. This was *not* field INP or a real-device benchmark. It suggests large fully expanded outlines deserve attention, but does **not** justify introducing list virtualization, changing accessibility semantics, or adding large third-party UI libraries.

The production build already splits routes into separate chunks through the file-route router, and the asset audit showed roughly 953 KB uncompressed JavaScript across all generated chunks (not the initial route). No evidence yet shows an expensive chunk always loading on the wrong route; therefore no speculative code splitting, Tailwind restyling or dependency replacement was performed.

## Implemented improvements

1. **Compact expand/collapse state** — the outline previously materialized one `Map` entry per node for Expand all / Collapse all, even when all entries were identical. Now a global `boolean | null` signal represents that default, and the overrides `Map` holds only individual toggles/auto-expanded ancestors. This changes the global action's bookkeeping from building an O(N)-sized override map to resetting a small map and setting one flag. Rendering all expanded rows is still O(N).
2. **Shared subtree progress index** — the study reader previously computed `sectionProgress(props.nodes)` for its selected-node summary while its `GuideOutline` independently computed the same full-tree progress. The reader now owns one memoized index and passes it to the outline. The outline retains its own index when used independently by the structure editor and other callers. This avoids a duplicate O(N) rollup on study tree changes.

The UI, DOM structure, labels, navigation paths, keyboard controls, styles, and tree content are unchanged. Expansion preserves individual toggles and automatically opened selected-node ancestors; tests cover both modes and parent-provided progress updates.

## Explicit non-changes

- **No virtualization or lazy DOM mounting on large expanded outlines:** would require additional keyboard/scroll/accessibility engineering. All expanded nodes remain accessible and visible.
- **No new bundle splitting:** existing file routes already split code, and total asset bytes are not equivalent to initial-route transferred bytes.
- **No arbitrary CSS pruning:** no demonstrated unused runtime CSS was established.
- **No editor rewrite:** Phase 3 already removed redundant snapshot encoding without changing its safety model.

## Verification and remaining measurements

The functional test suite must pass alongside PostgreSQL and Chrome acceptance. To claim any *timing* improvement, rerun the controlled 500-node browser expand-all benchmark on this branch and compare multiple identical runs to the Phase 0 median, with the same Chromium version, CPU, fixture depth and throttling settings. The current optimization is supported by code complexity and regression tests; **there is no measured latency delta yet**. On a real low-end device, capture field interaction duration before considering further DOM changes.

These refinements are stacked onto Phases 1–3 in `perf/phase-4-rendering-delivery`; backend Phase 1 contract is still a prerequisite for deployment.

## Merge readiness review — 2026-12-03

- **Implementation and regression coverage complete:** compact outline expand/collapse, shared study progress rollup, representative 500-node DOM regression and existing route-chunk review. No further unmeasured production optimization is required for this phase.
- **Latest passing frontend CI:** [GitHub Actions run 47050357989](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/47050357989), frontend SHA `79c9f5bc20aab024a0d338c6eb8d4732d61ad741`. Typecheck, lint, unit tests, production build, Chrome browser acceptance with disposable PostgreSQL and live frontend/backend integration all passed.
- **Merge relationship at review time:** `perf/phase-4-rendering-delivery` was 33 commits ahead of `main` and zero behind, so it can be fast-forwarded directly (it includes frontend Phases 1–3). Recheck this against `main` immediately before merging because branches may advance.
- **Mandatory cross-repository dependency:** the frontend Phase 1/2 summary decoder requires the enriched guide-list contract from `solve-tracker-backend` branch `perf/phase-1-guide-summaries` (the `perf/phase-2-dashboard-loading` backend branch points to equivalent changes at this review). That backend branch was 11 commits ahead of backend `main` and zero behind. **Merge and deploy backend changes before deploying the frontend changes.** Confirm backend CI checks and migration/deployment readiness independently; successful frontend CI against a selected backend revision does not prove the current deployed backend has the contract.
- **Performance claims:** existing Phase 0 500-node synthetic expand-all median is 104.7 ms; an identical post-Phase-4 timing run is **not yet available**. This is a measurement limitation, not a failed correctness gate. Do not claim a percentage speedup. Rerun comparable benchmark if a quantified browser-latency outcome is required; field INP remains unmeasured.
- **Final merge gate:** ensure no new changes have landed on either `main`; backend summary contract is merged; required GitHub checks remain green at the intended merge heads. Avoid changing the already verified frontend code simply to obtain a benchmark number.
