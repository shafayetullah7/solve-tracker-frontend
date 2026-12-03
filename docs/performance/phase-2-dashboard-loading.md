# Phase 2 — Dashboard loading optimization

## Scope and implementation

Phase 2 is stacked on Phase 1. The frontend dashboard's **Continue learning** loader now uses the list response's compact per-guide `summary`, including authoritative progress and a validated resume destination. It no longer issues enrollment or full-tree requests for each of the five visible guides.

The dashboard continues to fetch independent sections concurrently: progress summaries, activity, four small problem previews and the continue-learning guide list. Those four problem previews are intentionally **not** combined: they use different filters/sort orders and each is a bounded list (one count-only query, three five-item lists). Adding a backend aggregation endpoint would couple independent refresh/error states and add query orchestration without a verified benefit. No new endpoint or migration is required for Phase 2.

Summary refresh now cancels the previous in-flight progress request, matching the existing cancellation used for other dashboard sections. Existing loading/error/retry boundaries remain independent.

## Verified browser results

An authenticated disposable PostgreSQL acceptance fixture contains at least 50 active guides. Browser requests were observed for a fresh document visit to `/app`:

| Measurement | Phase 0 | Phase 2 |
|---|---:|---:|
| All dashboard API requests | 19 | **9** |
| Enrollment + full tree requests for five continue-learning cards | 10 | **0** |
| Guide-list requests | 1 | **1** |

Phase 0 dashboard baseline: [Phase 0 lab report](https://github.com/shafayetullah7/solve-tracker-frontend/blob/perf/phase-0-baselines/docs/performance/phase-0-initial-results.md) / [run 47044055071](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/47044055071).

Phase 2: [browser acceptance run 47048890001](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/47048890001); its Chrome job passed all 16 scenarios and printed `Phase 2 browser dashboard API request count: 9`. This run's frontend unit-test job failed on a preexisting dashboard-card test fixture type mismatch introduced by the refactor, which was corrected in a subsequent commit; use the later fully passing run for final verification.

The 19→9 improvement is **10 fewer requests (~53%)** under the tested five-guide dashboard scenario. This is a request-count comparison, not a measured faster LCP/INP or database p95 claim. The dashboard's existing four problem-preview requests still execute.

## Trade-offs and deferred items

- The Phase 1 summary path uses the authoritative gated evaluator for gated guides; its SQL cost remains potentially dependent on gated-guide count. The Phase 2 dashboard is capped at five guides.
- Don't add a dashboard-wide backend aggregation endpoint without measuring database plans, payload sizes, and latency first.
- Continue learning now uses the same validated resume fallback as the guide library, instead of independently reconstructing it from full trees.
- No further code splitting, virtualization or caching was introduced.
- **Deployment:** Phase 1 backend summary contract must be deployed before either Phase 1 or Phase 2 frontend.
