# Learning private beta: staging execution and evidence

**Status (2026-12-02): USER-DEFERRED.** This is a *future runbook*, not a log of staging work performed. **Do not deploy or run destructive restore exercises based on this document.** The [development closeout](./LEARNING_DEVELOPMENT_SIGNOFF_2026-12-02.md) records the verified application SHAs and 10/10 disposable-Chrome acceptance.\n\nUse this alongside [LEARNING_BETA_RELEASE_GATE.md](./LEARNING_BETA_RELEASE_GATE.md).

## Preconditions

- Staging is isolated from production; no production user records or credentials.
- Frontend and backend are deployed from recorded full commit SHAs on `feature/learning-experience`.
- The staging database has been backed up and its restore destination is isolated; do not use the same database for destructive rehearsal.
- Two test accounts are available (author/learner A and isolated account B).
- Record the browser name/version, viewport, URLs, test account aliases (never passwords), timestamps, frontend/backend SHA, and run URLs.

## Browser walk-through (mark Pass/Fail with screenshot/video)

1. **Workspace:** Navigate to Learn from the dashboard, create a guide, and use it on a narrow viewport and in dark mode. Verify focus visibility, menus, keyboard-only navigation, and accessibility labels.
2. **Curriculum:** Create a root and nested steps, reorder or move nodes, save the structure, refresh, and confirm hierarchy and progress survive.
3. **Content:** Create text, code, checklist, activity, diagram and image blocks. Refresh and check exact persisted content. Verify unsupported portable content shows an explicit error instead of being silently lost.
4. **Assessment:** Add true/false, numerical, single- and multiple-choice questions. Save, publish, take an attempt and review the result. Make a second attempt and check that the earlier result stays unchanged.
5. **Concurrent authoring:** With the same guide in two tabs, save different changes and confirm a stale revision cannot overwrite newer data. Test interrupted network during assessment save and publish; retry the same operation without duplicate published revisions.
6. **Coding problems:** Link a judge URL from a study step, add the problem to the library, mark solved and then unsolved, and verify the study step reflects both changes. Verify the problem detail backlink returns to the correct guide step. Delete a linked problem and verify the guide remains accessible with appropriate status.
7. **Privacy:** Log in as B and try A's guide/assessment/attempt URLs. A's private data must never render in HTML or API responses. Log out while pages are loading and confirm stale responses never reveal prior-account data.
8. **Recovery:** Kill the app tab with unsaved changes, test what survives, and record the current limitation explicitly. Do not claim navigation prompts offer crash recovery.
9. **Mobile/accessibility:** Repeat core routes at 320px, 375px, 768px and desktop widths; at 200% browser zoom; with reduced-motion enabled; keyboard-only and screen reader smoke. Look for clipped controls, unreachable dialogs and focus traps.

## Database restore rehearsal (staging or disposable environment only)

1. Create a logical backup of the source PostgreSQL staging database.
2. Restore it into a **new, isolated** PostgreSQL database with matching server version/extensions.
3. Compare schema and row counts for users, learning guides, nodes, blocks, assessments, revisions, questions and attempts.
4. Point a separate application instance at the restored database and verify the guide, assessment and learning content is readable.
5. Record backup location, encryption, access control, restore duration, operator, outcome and the recovery procedure. Remove temporary test data only after confirming the source was unaffected.

GitHub's `Learning refactor checks` workflow now exercises logical PostgreSQL dump/restore and compares key learning-table counts on disposable CI databases. That does **not** substitute for a staging restore with production-like permissions, encryption and infrastructure.

## Release decision log (current status: development complete, staging deferred)

| Gate | Outcome | Evidence / exact application SHA |
| --- | --- | --- |
| Frontend CI / typecheck / production build | **PASS** | [Run 46824012637](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/46824012637), frontend `1ea130e9318f5ff24690c23e93a5d814a7aaf71a` |
| Backend QA and migration checks | **PASS** | [Backend QA 46818476292](https://github.com/shafayetullah7/solve-tracker-backend/actions/runs/46818476292), [refactor checks 46818476456](https://github.com/shafayetullah7/solve-tracker-backend/actions/runs/46818476456), backend `9538ec7c629db9d09a7795bd0abc7357513496d1` |
| Same-origin HTTP acceptance | **PASS** (disposable CI only) | [Run 46824012637](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/46824012637) |
| Real browser walk-through | **PASS 10/10 representative Chrome flows** (CI only, not manual staging) | [Run 46824012637](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/46824012637); trace/results artifact |
| Two-account guide isolation | **PASS** in browser and backend tests | Same run and backend QA; not a deployed privacy audit |
| Production-like media upload/deletion | **DEFERRED** | Requires staging/provider credentials and human review |
| Staging database backup/restore | **DEFERRED** | Disposable CI restore checks are not staging restore proof |
| Deployment rollback / forward-fix | **DEFERRED** | No staging deployment or reversal executed |
| Production-like accessibility and performance review | **DEFERRED / PARTIAL** | Chrome smoke verifies mobile guide/editor and appearance, not full WCAG or load acceptance |
| Private-beta launch approval | **NOT GRANTED** | Explicit future release-owner decision |

**When Step 5 is reactivated:** use isolated staging accounts, record actual deployment SHAs, provide screenshot/log evidence per row, rehearse restore/rollback safely, test external media, obtain named operational owners, and re-run affected CI if application code changes. A documentation update alone is not a new successful staging test.

**Decision:** Development milestone closed; **staging and private-beta rollout remain intentionally deferred**. Do not treat this page as a release authorization.
