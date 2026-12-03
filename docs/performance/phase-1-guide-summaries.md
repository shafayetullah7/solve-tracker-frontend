# Phase 1 — Guide library summary optimization

## What changed

The library previously made one paginated guide-list request, then one enrollment request and one complete curriculum-tree request **per guide**. The frontend also rendered partially enriched rows while those requests completed.

The backend now adds a compact `summary` to each guide-list item:

- `progress`: completed/total required steps and percentage
- `resumeNodeId`: validated resume destination or the first unfinished required step (falling back to the first step)
- `nextTitle`: label for that destination
- `lastActivityAt`: last enrollment activity, if present

These values are calculated from **three batched page-scoped reads** (active nodes, enrollments, and recorded completions) instead of loading complete trees separately for every library card. All reads are scoped to the authenticated guide owner and current paginated guide IDs.

When a guide has gated/assessment completion, the backend deliberately reuses the authoritative gated evaluator to preserve correctness. Gated guide evaluation is concurrency-bounded and may still require per-gated-guide SQL; a future bulk gated evaluation is a separate optimization if profiling identifies it as common. No gated progress is approximated.

The frontend now performs only `api.list(...)` to render the library, and no longer invokes `enrollment` or `tree` from the library view. Existing cancellation, retained-results, pagination, filter/search and lifecycle revalidation remain intact.

## Measured browser comparison

Both comparisons use **50 active guides**, first page of 50, in a disposable PostgreSQL database:

| Metric | Phase 0 | Phase 1 |
|---|---:|---:|
| All browser API requests on guide-library load | **103** | **3** |
| Per-guide tree requests | 50 | 0 |
| Per-guide enrollment requests | 50 | 0 |
| Guide-list requests | 1 | 1 |

- Phase 0: [run 47044055071](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/47044055071)
- Phase 1: [run 47047994878](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/47047994878); Chrome acceptance PASS, 15 scenarios including a 50-guide regression.
- Backend SQL Phase 0 median was 461 statement calls for 50 guides. Phase 1 **SQL statement counts have not been remeasured** using the same profiler; do not claim a measured database speedup yet.

The reduction from 103 to 3 API requests (about 97%) is confirmed for these mostly empty, disposable guide fixtures. Production speed and large gated-guide workloads remain unmeasured. HTTP count reduction by itself is not an LCP/INP improvement guarantee.

## Contracts and deployment safety

The backend's `GET /learning/guides` list items now require `summary`. The updated Nest OpenAPI snapshot and generated frontend TypeScript client types are committed on the respective `perf/phase-1-guide-summaries` branches. Frontend response decoding rejects missing/invalid summaries.

**Deployment order matters:** deploy the backend providing the enriched list contract **before** deploying the updated frontend. The old frontend can ignore extra response fields; the new frontend requires them.

## Verification criteria

- Backend unit/SQL tests and OpenAPI check pass
- Frontend typecheck/lint/unit tests/build pass
- Real Chromium journey loads 50 cards from one list call without tree/enrollment fetches
- Existing filter, archive/unarchive, resume and progress experiences remain working
- No changes to unrelated reader/editor/dashboard behavior

Phase 2 will separately replace dashboard's own per-guide enrichment path. Its current fan-out is intentionally unchanged in Phase 1.
