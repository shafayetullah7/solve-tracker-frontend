# Learning Experience — Phase 1E integrated acceptance

**Scope:** Verify that the actual production frontend, same-origin API proxy, Nest backend, and a disposable PostgreSQL test database work together on matching `feature/learning-experience` branches. This is an acceptance gate for the correctness/recovery slices (1A–1D), not a new product feature.

## Automated gate

Workflow: `.github/workflows/learning-experience-qa.yml`, job **Live frontend + backend acceptance (PostgreSQL)**.

- Checks out the frontend and the matching backend feature branch.
- Uses pinned Node/pnpm and a disposable PostgreSQL database whose name ends with `_test`.
- Builds both production entry points and applies the backend migrations.
- Executes `scripts/test-learning-live-acceptance.mjs`, which boots both processes and tests through the frontend's `/api` proxy.
- Covers anonymous routing, authentication/cookies, private guide creation, curriculum step creation, content save/read, idempotent retry, conflicting operation IDs, stale content revisions, ownership isolation, Markdown import with fenced code, JSON export and Markdown export.
- The separate frontend job also runs typecheck, lint, unit tests and production build. Backend unit, HTTP/database and OpenAPI verification remains in the backend branch's workflow.

Local reproduction requires **two repositories** checked out at their matching development branches, with the backend at `./backend` inside the frontend workspace for the acceptance script. Configure the isolated `TEST_DATABASE_URL` and test-only auth environment from the workflow. Build both, migrate the test database, then execute `node scripts/test-learning-live-acceptance.mjs`. **Never point this test at a development or production database.**

Important: the frontend workflow triggers on **frontend pushes** or manual dispatch; a backend-only push does not automatically rerun cross-repository acceptance. Rerun this workflow after backend changes, and before any final merge.

## Manual browser gate — still required

Automated HTTP and SSR checks do **not** prove client-side interaction behavior. Perform the following in a staging deployment with both matching branches and test accounts (not production data).

| Scenario | Required observation |
|---|---|
| Desktop editor | Create a step, edit text and code, wait for autosave, reload; exact content remains |
| Save failure | Block network while editing, then restore it; draft remains available and retry does not lose changes |
| Two tabs | Open same step twice; save in A, then save stale draft in B; B receives a conflict, does not overwrite A |
| Recovery | In B, check server version; B's draft stays unchanged; only an explicitly confirmed reload may discard it |
| Navigation | Try switching steps with unsaved content; a leave guard appears and draft is not silently dropped |
| Browser crash | Validate current behavior and record lost unsaved edits; persistent local draft restoration is **not implemented** |
| Unsupported content | A future-version or malformed block prevents editing/save instead of being replaced with blank text |
| Markdown import | Preview and commit the Embedded Rust sample with headings and fenced code; headings inside code remain code |
| Import/export | Export the imported guide as JSON and Markdown and verify supported block order and content |
| Assessment references | A guide with quiz references reports unsupported export/duplication clearly; no silent content removal |
| Private content | A second account cannot read another account's guides or their content |
| Responsive/accessibility | Repeat editor, recovery and import flows on narrow viewport, keyboard-only and high zoom |
| Session expiry | Confirm a failed/expired session never clears the unsaved draft without deliberate user action |

Document screenshots or screen recordings, expected/actual behavior, account isolation, viewport, environment, and issues with severity. Recheck critical paths in light and dark appearance.

## Exit criteria

Phase 1E can be signed off only when:
1. Both independent CI jobs and the live cross-stack job pass on the current branch heads.
2. The backend's PostgreSQL learning integration and API contract gates pass.
3. The manual browser matrix above is executed, and no unresolved P0/P1 correctness, data-loss or privacy failures remain.
4. Any exclusions are explicitly documented (e.g. persistent browser-crash drafts, lossless assessment bundles, and richer content types), not marked as implemented.

**No PR or merge is required for this gate.** Keep `main` unchanged until the agreed release milestone.
