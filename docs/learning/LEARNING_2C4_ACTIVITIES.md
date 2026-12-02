# Study Guides — Hands-on activity blocks (initial slice)

Status: **Phase 2C4B lifecycle and portability coverage committed. Full execution/acceptance deferred.**

## Scope

A new structured `activity` content block for learners' practical tasks:
- Required title (1–160 characters) and Markdown instructions (1–16,000 characters)
- Optional expected outcome (up to 4,000 characters)
- Optional estimated time (integer 1–480 minutes)
- Exactly four permitted payload fields; no executable code, remote embeds, embedded scripts, file uploads or automatic grading

Activities are instructional content inside a study guide. Completing an activity does **not** independently update a learner's required-step completion or create submissions. This can be added later with a dedicated attempt/progress model.

## Integration

Backend: `learning-activity-payload.ts`, block enum, strict Zod request and portable JSON schema, normalization, additive PostgreSQL migration and OpenAPI snapshot.

Frontend: `ActivityBlock` renders authored Markdown through the existing safe reading renderer. The content editor can insert, change and preview an activity, with invalid-draft protection for autosave and manual save. The read-modify-write and save-readback guards recognize activities.

Markdown export intentionally produces a readable activity description, including instructions and expected outcome. Portable JSON is the exact structured representation; Markdown reimport does not reconstruct the typed activity.

## Phase 2C4B — Activity lifecycle and portability

The existing PostgreSQL/HTTP learning integration script has new activity-specific assertions. These **have not been executed**. The script now covers:

- Saving an activity beside text, code, callout, math and diagram blocks, followed by typed PostgreSQL/API readback
- Repeated operation IDs, stale content revision conflicts, and malformed activity requests that must not modify saved content
- Portable JSON export, guide duplication, and import into a different guide without changing authored activity content
- Readable Markdown export retaining instructions, expected outcome and estimate while disclosing that Markdown reimport loses typed activity metadata

Frontend regression cases cover normalized read-after-write verification, detection of altered activity fields, acceptance of missing optional metadata, and blocking destructive rewrites of malformed stored activities.

The backend Markdown export test now exercises actual newline-containing instructions and outcomes to ensure that user-authored headings inside an activity do not create extra curriculum steps on Markdown reimport.

No learner-submission, grading or activity-specific completion state is introduced by this slice. These require their own planned API and data model.

## Next slice

Authored the portable JSON/guide-copy PostgreSQL and readback assertions in Phase 2C4B; these still require execution. Later work can support explicit learner attempts or responses, with a separate privacy, progress and grading model.

## Phase 2C4C — Private learner response drafts (new)

**Authored, not executed:** A dedicated `learning_activity_responses` PostgreSQL table and authenticated GET/PUT API for one private draft per learner, lesson node and stable activity identity. The API accepts an `expectedRevision` on every write, uses revision `0` for a new draft, and rejects stale updates with HTTP 409 rather than silently overwriting the learner's notes.

Study mode now includes a response textarea for activities carrying an `activityId`; learners can load a saved draft, edit it, explicitly save, and reload after conflict. Unsaved changes remain in the textarea after save failures. Neither saving nor reading a response changes step completion or quiz results.

**Identity requirement:** The existing authoring endpoint deletes and recreates content block rows. To prevent response loss from author edits, newly authored activity blocks receive a stable UUID (`payload.activityId`). The response table is keyed by enrollment + lesson node + that authored ID, **not** by the ephemeral database block row. New content writes reject duplicate authored activity IDs inside one step. Older activity blocks without `activityId` remain readable as instructional content but cannot save a learner response until upgraded by the author. Deleting a lesson node cascades deletion of responses; removing only an activity block currently leaves an inaccessible draft until the node is deleted, so lifecycle cleanup is still required.

The PostgreSQL/HTTP test fixture now includes owner-only privacy, first-save revisions, stale-write rejection and a response saved across an author content edit (and resulting block UUID replacement). A typed frontend API client and focused tests were added. These are **assertions authored**, not passing results.

Further cases now assert that portable guide exports and guide duplication never include private learner drafts. Import validation rejects repeated activity IDs inside the same lesson, preventing two authored activities from accidentally sharing one response.

**Not yet implemented:** automatic draft autosave, response revision history, submissions, grading, uploads, detached-draft cleanup and completed release verification. This phase also needs a canonical Drizzle snapshot/generation review, OpenAPI/type regeneration, session-recovery integration, and a live browser/DB pass before it can be considered complete.

## Phase 2C4D — Version history and recovery

**Authored, not executed:** Activity responses now have an immutable `learning_activity_response_versions` table. Each successfully committed first save or revision update writes a corresponding snapshot inside the same PostgreSQL transaction. An authenticated `GET /learning/guides/:guideId/activities/:blockId/response/history` endpoint returns up to 50 most recent revisions in descending order; it uses the same owner/enrollment/activity access gate as the current draft.

Study mode now offers **View history**, a revision picker and **Use this version in editor**. Viewing never mutates storage. Choosing a historical version changes only the unsaved editor text; **Save response** uses the latest known revision to create a new entry. Existing unsaved edits require confirmation before being replaced. If another session changes the draft, optimistic revision conflict blocks an overwrite.

Authored integration assertions cover chronological immutable snapshots, owner isolation, restore-as-new-revision, and continued accessibility after author-side block row replacement. The frontend API client has focused history decoding tests. This feature is **not** a full submission/attempt system and does not affect progress, grading or portable exports.

**Remaining before release:** generate the canonical Drizzle history snapshot and OpenAPI-derived TypeScript declarations, run migrations and all automated tests, verify browser behavior and session recovery, review accessibility and version retention/cleanup. History currently returns only the most recent 50 versions; no pagination or retention limit is enforced on stored versions. The companion activity-response migration from 2C4C is also still unexecuted.

## Phase 2C4E — Private response lifecycle protection

**Authored, not executed:** Replacing lesson content refuses to remove or reidentify an activity that still has a private saved response (`409 LEARNING_ACTIVITY_RESPONSE_EXISTS`). This protects responses and immutable revision history against becoming inaccessible when author edits recreate block rows. Activity metadata and ordering can still change if its stable ID is preserved.

The learner now has an explicit **Delete response and history** action with a permanent-deletion confirmation. It requires the current saved revision, prevents stale or cross-account deletion, and removes the response together with all history through its foreign-key cascade. Once deleted, the activity can be removed by the author; the learner may also start a fresh response while the activity remains.

Response creation, updates and deletion now use the same per-user row lock as guide-content mutations, serializing these operations with the author deletion guard to avoid concurrent orphaning.

Integration assertions cover blocked removal and identity changes with saved work, failed stale or cross-owner deletion, successful explicit deletion, empty history afterward, and successful content removal after cleanup. Frontend API tests cover deletion contracts.

**Recovery policy:** Soft-deleted learning nodes retain draft/history rows for normal node restoration. Physical node deletion cascades to activity responses and version history. Copying a guide copies only instructional activities, not learner responses. Subtree copying now duplicates authored block content and regenerates stable IDs for copied activities, without copying private learner drafts or progress (the integration case is authored but has not been executed).

**Remaining limitations:** No independent detached-response recovery once an activity is permanently removed; deletion is intentionally permanent. No configurable history retention, bulk cleanup, or response export. Canonical Drizzle snapshots, generated contracts, builds, migrations, integration runs, UI/accessibility reviews and security acceptance are still deferred.

## Phase 2C4F — Curriculum subtree content duplication

**Authored, not executed:** The existing `POST /learning/guides/:guideId/nodes/:nodeId/copy` mutation now duplicates all authored content blocks for each copied node in the subtree. It preserves source order, type, payload and schema version and rebuilds assessment/problem reference rows for newly generated database block IDs. Because activity responses attach to stable authored activity identities, every copied activity with an `activityId` receives a fresh one.

Learner-specific data (private response drafts and version history, step progress and assessment attempts) is deliberately not copied. The entire operation runs inside the existing user-locked transaction and existing idempotency/revision-check framework. An integration fixture asserts parent/child content, independent IDs, absence of inherited private drafts, and operation replay.

The source tree is not modified. **Deferred acceptance:** PostgreSQL migration state, compile/typecheck, full integration fixture and linked-assessment behavior under copy still need execution and review.

## Deferred verification debt

As agreed, the following were **not executed here**: TypeScript check, lint, unit tests, build, canonical API generation, Drizzle migration, PostgreSQL integration, browser/a11y review and CI workflows. The generated frontend declaration and backend OpenAPI snapshot were manually aligned pending canonical regeneration. No PR/merge to `main` was created.
