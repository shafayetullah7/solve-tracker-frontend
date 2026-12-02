# Learning Experience — release gate and current disposition

**Updated:** 2026-12-02.  
**Engineering verification:** Complete for the agreed development milestone.  
**Staging and operational verification:** **Explicitly deferred by user.**  
**Deployment/private-beta approval:** **NOT granted.**

Canonical [development closeout with requirement-by-requirement caveats](./LEARNING_DEVELOPMENT_SIGNOFF_2026-12-02.md). Historical [browser failures and repros](./LEARNING_STEP3_BROWSER_ACCEPTANCE.md) were resolved in Step 4.

## Verified application revisions (do not substitute documentation-only HEADs)

| Gate | Application SHA | Last verified result |
| --- | --- | --- |
| Frontend lint, typecheck, unit and production build | `1ea130e9318f5ff24690c23e93a5d814a7aaf71a` | **PASS** — [frontend workflow 46824012637](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/46824012637) |
| Same-origin HTTP acceptance, PostgreSQL migration and API contracts | Frontend SHA above + backend `9538ec7c629db9d09a7795bd0abc7357513496d1` | **PASS** — same [workflow 46824012637](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/46824012637); backend checked out by branch, exact runner SHA recorded in job summary |
| Real Chrome UI acceptance | Frontend SHA above / backend feature branch | **PASS — 10/10 scenarios** — [workflow 46824012637](https://github.com/shafayetullah7/solve-tracker-frontend/actions/runs/46824012637) |
| Backend QA, unit/integration/security/API checks | `9538ec7c629db9d09a7795bd0abc7357513496d1` | **PASS** — [backend workflow 46818476292](https://github.com/shafayetullah7/solve-tracker-backend/actions/runs/46818476292) |
| Backend refactor/migration/integration checks | Same backend SHA | **PASS** — [backend workflow 46818476456](https://github.com/shafayetullah7/solve-tracker-backend/actions/runs/46818476456) |

Automated fixtures use disposable PostgreSQL `_test` databases. Subsequent documentation-only commits do not amount to a new application verification. Any change to application code requires new acceptance evidence before deployment.

## Chrome browser scenarios verified

- Authenticated guide creation and root curriculum step.
- Nested curriculum interaction and canceled/confirmed unsaved title discard.
- Lesson content editing, database autosave and reload.
- Saving a coding problem URL from the editor.
- Studying the saved content with navigation.
- Assessment question authoring, publication, learner attempt and result.
- Portable JSON export, preview and import through the UI.
- Light/dark/system appearance persistence and basic keyboard focus.
- Mobile guide overview/editor without unintended horizontal overflow.
- Second-account inability to read another account's private guide.

These ten smoke journeys do **not** prove exhaustive rich-block authoring, manual short-answer grading, full WCAG 2.2 AA compliance, multi-browser compatibility, performance or production-like operations.

## Current product limitations / honest scope

- **Supported:** Objective assessment definitions in portable structured JSON and same-owner guide duplication. The earlier statement that *assessments cannot be exported or duplicated* is **obsolete**.
- **Unsupported:** Embedded media bytes and cross-account image remapping in portable JSON. An image-containing guide cannot silently export losing its images; export fails explicitly. Image editor uploads and same-owner media duplication are separate features.
- **Unsupported:** Persistent browser-crash restoration of unsaved local drafts. Autosave, explicit save, revision checks, navigation guards and in-memory retry are present but are not a crash-recovery service.
- **Media privacy:** Cloudinary delivery URLs may be accessible to anyone with the URL; API ownership checks are not equivalent to private CDN delivery.
- **Broader original requirements:** Dedicated undo, manual/self-graded short answer, and comprehensive assistive technology/a11y and high-zoom validation are **not** represented as fully certified.
- **Not in scope:** Public guides, collaborative authoring, AI features and similar Phase 8 extensions.

## Operational gates intentionally left open

- [ ] Staging deploy using matching frontend/backend revisions.
- [ ] Representative migration history, isolated backup/restore, rollback or forward-fix rehearsal.
- [ ] Real image upload/delivery/deletion and ownership verification in staging.
- [ ] Deployed logs, rate limits, health/alerts, incident ownership and recovery paths.
- [ ] Remaining manual visual/a11y/privacy spot-checks and performance benchmarks appropriate for the release.
- [ ] Explicit deployment owner and private-beta go approval.

These checkboxes are **not** failures of the agreed coding closeout; they are deliberately deferred release gates.

## Decision

- **Engineering development sign-off:** **COMPLETE**, at the pinned application SHAs, with stated exclusions.
- **Staging and operations:** **DEFERRED**, not passed.
- **Private-beta/public launch:** **NOT APPROVED**. Neither a green Actions badge nor this document authorizes deployment or merging into `main`.

See [staging execution instructions](./LEARNING_STAGING_EXECUTION.md) if the deferred release work is later resumed.
