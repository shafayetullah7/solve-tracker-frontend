# Learning experience — private-beta release gate

**Status:** Gate definition only. No release sign-off is implied by the existence of tests or workflows.

**Branches:** Both repositories use `feature/learning-experience`. Keep `main` unchanged until the release decision.

## Required automatic gates

Record the **exact commit SHA, run URL and outcome** for each gate on the latest heads. A passing run on an earlier commit does not sign off a later one.

- [ ] Frontend: `.github/workflows/learning-experience-qa.yml` — typecheck, lint, Vitest, production build
- [ ] Frontend: same workflow's live acceptance — matching backend SHA, clean PostgreSQL migrations, API snapshots and generated types, same-origin HTTP workflow
- [ ] Backend: `.github/workflows/learning-assessment-contract.yml` — lint, build, unit/e2e tests, Drizzle check, image-reference integrity, learning operations, data rights, privacy and API contract
- [ ] Backend: `.github/workflows/learning-refactor-check.yml` — separate build, disposable database migration rehearsal and complete learning HTTP integration suite
- [ ] Confirm each run checked out the intended backend/frontend SHAs, and repeat both frontend and backend gates after the **last** code change

The automatic acceptance database must be disposable, and its name must end in `_test`. Do not point any fixture, migration rehearsal or integration script at a development or production database.

## Manual staging acceptance (still required even if CI is green)

Use a non-production environment and at least two separate test accounts.

| Journey | Evidence needed |
| --- | --- |
| New learner | Create, search, archive/restore and resume a private guide; nested curriculum and required-step progress |
| Authoring | Add/reorder/duplicate blocks, images, diagrams, math, callouts, activities, checklists and code; reload persisted content |
| Failure recovery | Network loss during save/reload, stale two-tab revisions, reload confirmation and session expiration; no unintended draft discard |
| Assessments | Create/save/publish, attempt, partial answer, grading, retake, republish while an old attempt is open; old attempt remains immutable |
| Coding problems | Link existing problem, add missing problem, view step backlinks, mark solved and unsolved, delete/recreate a problem; gated completion reflects current resolution |
| Portability | JSON/Markdown preview/import/export for supported content; unsupported images and assessment references fail visibly without silent data loss |
| Privacy | User B cannot read or mutate User A guides, notes, answers, attempts, images referenced by private APIs, or linked activity |
| Workspace and accessibility | Mobile/narrow screen, high zoom, keyboard-only navigation, focus restoration, contrast, light/dark appearance, long code and deep trees |
| Operations | Database backup and restore rehearsal, schema migration history, safe media deletion, rate limiting, health checks, log redaction and rollback/forward-fix |

For each scenario capture expected vs actual, environment, viewport, screenshot or recording, commit SHA, and defect severity. Block launch on any unresolved critical access-control, data-loss, migration or accessibility failure.

## Explicit current limitations (do not misrepresent as complete)

- Portable JSON v1 does not package or remap Cloudinary image assets, and cannot export/duplicate guide-scoped assessment references. The backend intentionally rejects these operations instead of silently dropping data.
- Persistent unsaved browser-crash draft restoration is not provided by the basic assessment editor. Navigation guards and in-memory error recovery are not equivalent to crash recovery.
- Shared Cloudinary delivery URLs are public to anyone who knows the URL. Guide API privacy does not make the CDN delivery itself private.
- Tests in CI do not establish real browser interaction quality, backup restore correctness or operational health in a deployed environment.

## Release decision

- [ ] All latest-head automatic gates green (linked run URLs and SHAs captured)
- [ ] Manual staging matrix completed and reviewed
- [ ] No unresolved P0/P1 defects
- [ ] Known exclusions acknowledged in beta announcement and help copy
- [ ] Restore procedure demonstrated; monitoring, escalation and rollout/rollback owners named
- [ ] Small beta rollout approved; do not silently switch to public release

**Current status:** Not signed off. Resolve open checks above, then update this document with evidence before merging or deploying.
