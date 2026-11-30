> **Superseded architecture (2026-11-30):** This document preserves the historical
> local-filesystem / `assetId` implementation record. The active design reuses
> the existing `POST /media` Cloudinary uploader, persists `mediaId` in image
> blocks, and links blocks via `learning_media_links`. There is no separate
> private image uploader, signed CDN URL, or `delivery_type` column.
> Regular Cloudinary delivery URLs are public to anyone holding the URL.
> Database migration snapshots, legacy-data backfill (if needed), and
> integration verification are still outstanding. Do not follow the old
> filesystem activation instructions below.

# Study Guides — Phase 2C5A: Image asset foundation

Status: **Image metadata, local private storage adapter, authenticated retrieval route, and test sources committed. No image uploads or editor rendering enabled. Not verified.**

## Architecture decision

Use **guide-scoped private image assets**, not arbitrary external URLs or public file buckets. Each stored asset must belong to a guide; authorized readers must prove guide ownership before obtaining its contents. Provider object keys are server-only. A future image block should reference an `assetId` and descriptive alt text, never a raw storage key.

The initial PostgreSQL table `learning_image_assets` contains its ID, guide ID, private storage key, MIME type, byte count, SHA-256, decoded width/height, required alt text and creation time. Its guide foreign key cascades on permanent guide removal. A provider-side object deletion/reconciliation mechanism is still required to avoid leaving storage objects behind.

## First-pass admission policy

Only PNG, JPEG and WebP are eligible, with a compressed-size limit of **5 MiB**, maximum **8192 × 8192** decoded dimensions, and required nonblank alt text (up to 500 characters). SVG and other active/vector formats are excluded. A signature check rejects mismatched declared types before decoding. **The current signature check is not proof of a valid image**: a future upload endpoint must use a trusted decoder to validate the whole file, verify actual dimensions and resource limits, reject decompression bombs and dangerous metadata, re-encode to safe output, and compute the SHA-256 itself. Never trust client-supplied dimensions or hashes.

## Phase 2C5B — Private local storage and authenticated reads

**Authored, not executed:** A private, opt-in single-host filesystem adapter and authenticated retrieval endpoint have been added on the backend.

Set `LEARNING_IMAGE_STORAGE_DIR` to an absolute directory outside any public/static web root. If the environment variable is absent or relative, storage reads and writes fail closed. The adapter generates random 128-bit, path-safe object keys; creates files exclusively with restrictive permissions; rejects traversal keys and symbolic-link targets where supported; and verifies the stored file size, PNG/JPEG/WebP signature, and SHA-256 digest before returning bytes. Only internal code can currently call the write method. **It must receive already fully decoded and safely re-encoded raster bytes**; the filename/header checks are insufficient for raw user uploads.

`GET /learning/guides/:guideId/images/:assetId` is protected by the existing authentication/security guards and verifies the asset belongs to a guide owned by the requesting account and not soft-deleted. It returns image bytes with a supported MIME type and `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and `Cross-Origin-Resource-Policy: same-origin`. Non-owned assets return 404; missing/corrupt/unconfigured storage returns a generic 503 without leaking provider paths.

An OpenAPI snapshot addition and focused filesystem/controller tests were committed. **These tests and the database migration have not been executed.** The provider remains intentionally single-host and not appropriate for multi-instance or ephemeral deployments. Backup, quotas, retained-file cleanup, and provider reconciliation remain necessary.

**Still disabled:** public image creation/upload API, file decoding/re-encoding, verified metadata registration, editor image block, image rendering, portable asset import/export, and cloud storage. No client-facing upload form should be introduced until those dependencies are implemented and verified.

## Phase 2C5C — Guarded image ingestion foundation

**Authored, not executed:** The backend now has `LearningImageIngestionService` with a deliberate decoder dependency (`LEARNING_IMAGE_DECODER`). Its registered default implementation is `DisabledLearningImageDecoder`, which rejects all ingestion. This is intentional: the project does not currently declare a trusted raster decoding/re-encoding dependency in its package/lockfiles. Signature checks alone cannot safely process arbitrary image content.

The internal ingestion service performs initial MIME/size checks, validates required alt text, calls a decoder expected to **fully decode and safely re-encode** bytes, validates returned format/dimensions, verifies guide ownership and archive/deletion status under the existing user-row transaction lock, enforces a limit of **100 assets per guide**, writes to private storage, and registers server-derived metadata in PostgreSQL. It attempts file cleanup when the insert **or transaction commit** fails, and never exposes the private storage key in its receipt. Tests with a fake decoder cover fail-closed behavior, invalid requests, authorization, quota, successful metadata staging and commit failure cleanup. **The fake decoder tests validate orchestration only, not actual image safety.**

**Not complete or enabled:** no multipart/raw upload endpoint, no real decoder, no generated decoder-native safe output, no image block, no UI. Before enabling, integrate a pinned, reviewed image decoder (for example a maintained native raster library), regenerate and verify the package lockfile, impose decoder pixel/resource limits, strip metadata and animation, validate actual encoding and dimensions, and add malicious-file tests. Rate limiting, durable orphan-file reconciliation, storage quota accounting, backups, private retrieval acceptance, and migration/OpenAPI generation are outstanding. An owner row lock does not eliminate crashed-process orphan files; background reconciliation or transactional outbox cleanup is needed.

## Phase 2C5D — Sharp decoder adapter (opt-in)

**Authored, not executed:** `SharpLearningImageDecoder` now implements the image decoder contract. The backend's decoder provider remains disabled by default; setting `LEARNING_IMAGE_DECODER=sharp` explicitly selects the adapter, but there is **still no HTTP upload route**.

The implementation rejects input unless its declared MIME and PNG/JPEG/WebP signature agree, then uses a bounded Sharp/libvips pipeline with `failOn: 'warning'`, `limitInputPixels: 16_777_216`, `limitInputChannels: 4`, `animated: false`, and `pages: 1`. It rejects multi-page/animated content, unsupported input formats, images wider or taller than 8192 pixels, and images above the pixel cap. It decodes, auto-orients, and re-encodes to a fresh **single-frame WebP** (quality 85), without enabling metadata preservation. The result is independently checked for WebP signature, MIME, pixel bounds and a 5 MiB output cap. Input PNG/JPEG/WebP can become WebP; the ingestion orchestrator now correctly accepts normalized MIME output.

**Dependency activation blocker:** `sharp` is not yet declared or locked in the backend package manifest/lockfile. The adapter uses lazy runtime module loading so existing frozen installs and builds are not disturbed. Explicitly setting `LEARNING_IMAGE_DECODER=sharp` now checks for the installed module during application startup and fails fast if unavailable. Before opting in, install a reviewed, pinned Sharp version in the backend using the repository's pnpm version (for example `pnpm add --save-exact sharp@0.35.5`), commit **both** the updated `package.json` and generated `pnpm-lock.yaml`, confirm native libvips binaries for each target OS and Docker image, and rerun a frozen install. Version 0.35.5 is an example to review, not a verified deployment choice. Do **not** enable the decoder on a deployed environment before these checks.

Mock-backed adapter tests cover bounded constructor options, output normalization, failure on multiple frames, oversized/dimension-mismatched output, unsupported signatures, and re-encoding behavior. These test the adapter contract, not the native image processing library. Real PNG/JPEG/WebP fixtures (including EXIF, animated WebP, corrupt/truncated files, huge-dimension headers and metadata assertions) and adversarial resource/load tests remain required.

**Limitations:** Input is still processed in-process using Sharp when opted in; production protection should add concurrency/rate limits, worker isolation/resource constraints if appropriate, timeouts and metrics. An explicit HTTP upload endpoint, storage cleanup/reconciliation, full read/write/database integration and image-block portability are separate later slices.

## Phase 2C5E — Owner-authenticated multipart upload boundary

**Authored, not executed, disabled by default:** `POST /learning/guides/:guideId/images` accepts `multipart/form-data` with exactly one `file` and one `altText` field. Its multipart interceptor buffers at most one 5 MiB file and one 500-byte field, with a total of two parts. It reuses session authentication and origin/`X-Requested-With: practice` CSRF checks. The global security guard was narrowly amended to permit multipart requests on this route only; other non-JSON endpoints remain rejected.

A dedicated guard runs before multipart buffering. It requires **both** `LEARNING_IMAGE_UPLOAD_ENABLED=true` and `LEARNING_IMAGE_DECODER=sharp`; otherwise it returns an unavailable response. It limits requests to 20 upload attempts per user per hour in memory. This is a preliminary per-process throttle, **not** a distributed limiter or abuse-proof CPU/memory budget. Files are then validated, decoded/re-encoded and registered through the existing ownership-scoped ingestion service. Its response returns a private asset ID and safe metadata, never the storage key. The download endpoint from 2C5B remains separate.

**Do not enable yet:** `sharp` is not present in the committed backend dependency manifest or lockfile. An actual native decoder has therefore **not** been proven to work with the upload endpoint. Before deployment, pin and install Sharp with the repo's pnpm version, commit the generated lockfile, run real corrupt/animated/EXIF/huge-image tests, apply migrations, verify Docker filesystem persistence, and run HTTP security/integration tests. Add shared rate limiting, concurrency caps, observability, and durable cleanup for orphaned files before production. No image block/editor UI is connected yet.

The multipart controller and upload guard have source-level regression tests. These checks, the generated OpenAPI snapshot, type generation and all migrations remain **unexecuted** under our deferred-verification policy.

## Phase 2C5F — Private image content blocks

**Authored, not executed:** Learning steps now support a first-class `image` block with strictly typed `{ assetId, altText, caption? }`. No storage key, arbitrary URL, data URL or embed is accepted in the payload. The backend validates the shape and checks that every referenced asset belongs to the **same guide** before replacing lesson content, inside the content-revision/owner transaction. Subtree copy stays within that guide and checks its image references; it can reuse those guide-owned assets without duplicating private file objects.

The image block type has an additive PostgreSQL enum migration. The frontend study view renders only same-origin `/api/learning/guides/:guideId/images/:assetId` URLs built from validated UUIDs; the existing API proxy supplies session cookies. Images use alt text, lazy loading and an optional caption. The authoring editor preserves existing image blocks, edits alt text/captions, previews them, and blocks invalid image drafts from autosaving. Image blocks can be duplicated within the same guide as independent content references to the same private asset. **No +image insertion action is enabled yet**, because upload processing and activation are not verified.

Guide JSON/Markdown export and whole-guide copy deliberately return `409 LEARNING_PORTABILITY_UNSUPPORTED` for image blocks: portable v1 has no private asset package/remapping model. JSON import continues to reject image blocks and nonempty media manifests. This ensures content or asset references are not silently dropped or leaked. Removing an image block currently does **not** delete the asset; reference tracking, explicit asset deletion, orphan reconciliation and export/import of media bytes are follow-on work.

Source-level backend tests cover strict payloads and nonportable JSON; the PostgreSQL integration fixture includes missing and cross-guide image-reference rejections. Frontend tests cover authenticated path construction, inaccessible/missing display contexts, accessible captions, authoring preservation, and invalid-alt-text prevention. **None has been executed.** The enum migration, OpenAPI snapshot and generated TypeScript declaration updates must be canonically regenerated and verified before release.

## Phase 2C5G — Reference-aware deletion and retryable cleanup

**Authored, not executed:** Added `DELETE /learning/guides/:guideId/images/:assetId`, protected by the existing session, authorization and CSRF guards. The deletion service holds the owner's transaction lock, verifies the image is in the requested owner's guide, and counts every `image` content block referencing the asset **including blocks in soft-deleted/recoverable steps**. An asset still referenced by any step returns `409 LEARNING_IMAGE_IN_USE`; authors must remove those references first. A guide or step soft-delete does not immediately dispose of its media.

Unreferenced images enter a durable `deleting_at` pending state (additive schema migration). New content saves and subtree copies reject assets pending deletion; authenticated image retrieval excludes them. The service then attempts to unlink the file and, only after successful cleanup, finalizes metadata removal. If filesystem deletion fails, the pending metadata and private storage key remain for a later retry through the same endpoint. Already-missing objects are treated as a successful cleanup on retry. Regression tests cover ownership failures, in-use references, pending transitions, storage failures and retry behavior.

**Important outstanding gaps:** There is no scheduled reconciliation worker yet. A process crash can leave a pending row indefinitely until a retry occurs. An owner/account hard-delete or permanent guide purge could still cascade-delete metadata before deleting its private object, causing an untracked orphan. Automatic garbage collection must therefore be designed around a durable outbox or storage inventory reconciliation, with retention and backup rules. Per-asset deletion is not a substitute for full provider lifecycle management.

This slice requires running the `learning_image_assets.deleting_at` migration and generating canonical Drizzle snapshots, generated OpenAPI/types, and regression/security tests before being enabled in a deployable environment. **None has been executed.**

## Phase 2C5H — Conservative private storage reconciliation

**Authored, not executed:** `LearningImageReconciliationService` compares the configured private filesystem storage inventory against all registered `learning_image_assets` rows, including pending deletions and records on soft-deleted/recoverable guides. It reports registered/file counts, DB records whose objects are missing, untracked storage objects, and untracked objects older than **24 hours**. Inventory only enumerates path-safe 32-character hex filenames and does not recurse into directories or follow symlinks.

The service can retry up to **100 pending deletion records per invocation**, selecting only those marked `deleting_at` at least 24 hours earlier. Retries call the existing owner-lock-protected `LearningImageDeletionService`, preserving its reference checks, ownership verification, and missing-file idempotency. Untracked objects are **never automatically removed**: a missing DB row might indicate an in-flight transaction or a permanently deleted guide, and deleting by inventory alone can race legitimate uploads.

A backend operator command is committed:

- Audit only: `pnpm build && pnpm learning:images:audit`
- Opt-in pending cleanup: `LEARNING_IMAGE_RECONCILE_WRITE=true pnpm learning:images:retry-pending` (after a successful build and database migrations)

Both use the configured `LEARNING_IMAGE_STORAGE_DIR` and application database. The maintenance command logs **counts only**, not private storage keys, and it does not run automatically, add any HTTP endpoint, or create a scheduled task. Execute only after checking the environment, backups, database migration status, and asset directory. Unit-test sources cover non-destructive audits, selected pending retries and error accounting; **none of these tests were executed**.

**Outstanding production work:** A durable outbox or controlled hard-delete workflow must handle provider objects during permanent guide/account deletion. Until that is implemented, reconciliation merely *detects* orphaned objects; it does not delete them. Multi-instance leases/advisory locks, crash-resilient worker scheduling, observability, storage retention policy, backups and a verified disaster-recovery plan are still required. Do not present this manual maintenance capability as full automatic garbage collection.

## Phase 2C5I — Durable cleanup on permanent deletion

**Authored, not executed:** PostgreSQL now has an independent `learning_image_cleanup_outbox` table keyed by private storage object key, with `queued_at`, retry count and last-error timestamp. A database `AFTER DELETE` trigger on `learning_image_assets` inserts an outbox record in the **same transaction** as metadata deletion, including when image rows are deleted by `ON DELETE CASCADE` from a hard-deleted guide/account. The outbox has **no foreign keys** to deleted guides/users, so cleanup intent survives. Rolled-back hard deletes also roll back the queued item. Normal explicit asset deletion may leave a harmless queue entry for a file already unlinked; the worker treats `ENOENT` as successful.

A manual `LearningImageCleanupOutboxService` handles at most **100 queue entries** per run. It locks each entry with `FOR UPDATE SKIP LOCKED` in PostgreSQL, unlinks only that exact queued key from the configured private directory, and removes the entry after successful deletion (or `ENOENT`). A storage error preserves the entry, increments attempts, and delays retry for 24 hours. A crash or failed commit after unlink is safe to retry because `ENOENT` is accepted. The worker does not delete unknown filesystem objects and no timer/HTTP endpoint triggers it.

Commands (after verifying schema migrations, private mount and backup):
- `pnpm learning:images:audit` reports outbox depth alongside inventory counts without logging storage keys
- `LEARNING_IMAGE_RECONCILE_WRITE=true pnpm learning:images:drain-outbox` explicitly runs one bounded cleanup batch
- `LEARNING_IMAGE_RECONCILE_WRITE=true pnpm learning:images:retry-pending` retains the earlier per-asset pending deletion workflow

The SQL migration defining trigger and outbox, Drizzle schema, module service, maintenance command, mock-based worker tests, and a PostgreSQL integration assertion for guide hard-delete cascading cleanup are committed. **No migrations, test suites or builds have been executed.**

**Outstanding release work:** Verify trigger behavior with account deletion and transaction rollbacks, canonical Drizzle migration/snapshots, filesystem mount isolation, and crash/failure-recovery tests. Establish a scheduled operational worker with monitoring/alerts, backups, capacity limits, and policy for manually reviewed stale filesystem-only objects. Image uploads and editor insertion remain gated until Sharp and full end-to-end checks pass.

## Phase 2C5J — Media integration readiness guard

**Source committed, checks deliberately not run.** The backend now has `pnpm learning:images:readiness`, a read-only command that exits nonzero if Sharp is not pinned to an exact package version or the matching lockfile entry is absent, if required image migration SQL files are missing, if image upload/Sharp processing has already been enabled during the preflight, or if explicit operational verification flags are missing. The readiness tool makes **no database changes** and cannot itself certify correct native binaries or migration histories. It requires operator evidence for the migrations, real-image decoder fixtures, HTTP security, private storage/recovery, and regenerated API contracts.

The ingestion service now refuses decoder output unless it is normalized to **WebP** and within the decoded-pixel cap, in addition to verifying the signature and reported dimensions. Ingestion test fixtures were updated to use WebP results, with a negative case for an unexpectedly unnormalized decoder. This is a defense-in-depth check; the decoder and image fixtures still require native execution.

**Remaining blockers:**

1. Pin and install a reviewed Sharp release using `pnpm add --save-exact sharp@<reviewed-version>` on Node 26, commit the resulting `package.json` and `pnpm-lock.yaml`, confirm native binary availability in the container image and a frozen installation. Do **not** synthesize a lockfile manually.
2. Canonically generate/register the manually authored image migrations through the repo's Drizzle workflow, verify the migration history and apply the full chain on a dedicated disposable `*_test` database, including trigger/cascade and rollback scenarios. File presence alone does **not** establish migration registration.
3. Run native malformed, animated, metadata, oversized and concurrent image fixtures plus content, storage, outbox and HTTP integration cases; fix any failures.
4. Regenerate and check the OpenAPI snapshot and frontend generated API types, then run frontend typechecks and browser accessibility/security tests. The current checked-in artifacts were partly amended by hand pending canonical generation.
5. Verify private storage mounts, backup/restore, quota/reconciliation operational behavior, retry alarms and multi-instance limitations before enabling uploads.

**Gate remains closed.** Leave `LEARNING_IMAGE_UPLOAD_ENABLED` unset and `LEARNING_IMAGE_DECODER` disabled until every prerequisite is demonstrated. The next authoring UI insertion slice must not be treated as a substitute for backend verification.

## Phase 2C5K — Gated image authoring panel

**Authored, not executed and not enabled in routes:** Added a reusable `ImageUploadPanel` for Study Guide step editing. It allows choosing a PNG/JPEG/WebP file of at most 5 MiB, checks nonempty alt text, accepts an optional caption, previews the local image using a temporary object URL (revoked on selection changes/unmount), displays uploading/error status, and inserts a typed image block only after validating a guide-matching private upload receipt. The callback receives an `AbortSignal`, and the panel aborts a pending call when unmounted. No provider object key or raw external image URL is accepted in the authored content.

`NodeContentEditor` requires **both** `imageUploadsEnabled={true}` and an injected `uploadImage(file, altText, signal)` callback before showing the `+ image` control. Neither is currently supplied by the app's route, so end users cannot access the upload panel yet. The upload transport must later use the authenticated same-origin `/api` route with multipart `FormData`, `X-Requested-With: practice`, same-origin cookies, proper abort/session-recovery semantics and no manual multipart `Content-Type` header. The common JSON-only API client is not yet extended; this change intentionally does not bypass its security handling with an ad-hoc `fetch`.

After upload succeeds, a new image block enters the **unsaved local lesson draft**. It uses the existing lesson save/revision mechanism; upload success is not equivalent to lesson save success. If the user discards the draft or an upload returns an invalid receipt, the newly stored asset may be unreferenced and requires explicit deletion or future orphan lifecycle reconciliation. A 200-block lesson limit and disabled/read-only editor state prevent opening the upload panel; an asset receipt alone never automatically writes the lesson.

Tests are committed for selection limits, alt text and receipt tampering, default-disabled insertion, and insertion after successful callback, but have **not run**. The panel currently exposes an indeterminate processing status, not measured network byte progress. Before wiring the route, verify the real multipart client, errors, CSRF/session behavior, canceled requests, private storage quota, and save failure/retry behavior.

## Phase 2C5L — Authenticated multipart API transport

**Source committed; tests and deployment checks not executed.** The shared API client now supports an explicit `formData` request property, mutually exclusive with its existing JSON `body` property. It reuses the same validated `/api` path construction, same-origin cookies, `X-Requested-With: practice` write header, abort/timeout behavior, authentication epoch checks, one-time refresh recovery, terminal-session invalidation, and structured errors. It deliberately **does not** set a multipart `Content-Type`; the browser generates the boundary. Hand-provided multipart content-type headers are rejected, as are GET multipart bodies and requests attempting to send both JSON and multipart content.

`createLearningGuidesApi(client).uploadImage(guideId, file, altText, signal)` validates the guide ID, local file type/size and alt text, sends exactly two multipart fields (`file`, `altText`) through the shared API client, and verifies the returned asset is a valid guide-owned normalized WebP receipt before returning it. The existing upload panel's `onUpload` callback can eventually be supplied by this method **only after the backend image release gate passes**.

The editor currently receives neither `imageUploadsEnabled` nor `uploadImage` from its route, so users still cannot invoke the upload interface. This phase does not turn on `LEARNING_IMAGE_UPLOAD_ENABLED`, install Sharp, run database migrations, or expose any new public route. The transport is prepared, not released.

New source-level regression tests cover browser-managed multipart headers, conflicting bodies, session refresh and retry, aborts, guide/image validation, and forged or cross-guide receipts. **No tests were executed.** Before release, verify multipart behavior through the SolidStart proxy (including request-size and CSRF headers), avoid duplicate uploads after ambiguous network failures, confirm native decoder availability and persisted filesystem mounts, and resolve the generated types/migration readiness blockers from Phase 2C5J.

## Phase 2C5M — Release hardening of the gated upload panel

**Source committed; execution deferred:** The authoring panel now avoids creating local object URLs/previews for files that fail the accepted type and size policy. Its in-progress upload has a distinct **Cancel upload** action that aborts the active request, avoids inserting a late receipt from an aborted attempt, and tracks each attempt separately so a late response cannot overwrite the state of a newer attempt. The cancellation message explicitly warns that the backend may have finished processing even if the browser aborted; failed/aborted requests must not be treated as proof that no private asset was created. Regression test sources cover unsupported file preview and cancellation with a late successful response.

**Do not interpret cancellation as server rollback.** Avoid automatically retrying ambiguous uploads without checking the result and eventual unreferenced asset cleanup. The feature remains unavailable to normal users because the editor's route still supplies neither the upload enablement flag nor an upload callback.

The SolidStart `/api` proxy's handling of multipart streaming, request body limits, upload errors, cancellation, and headers was **not confirmed by this source inspection**. This must be explicitly checked against the actual route implementation and a running frontend/backend before activation. Sharp remains unpinned and not installed via the committed backend lockfile, and migration/contract/native fixture verification is still outstanding. No builds, tests, migrations, or browser checks were executed.

## Phase 2C5N — Retry-safe image upload identity

**Source committed, not executed; uploads remain disabled.** The image upload endpoint now requires the `X-Upload-Request-Id` UUID header. PostgreSQL image metadata contains an optional `upload_request_id` and server-derived `upload_request_hash`, with a unique index on `(guide_id, upload_request_id)`. The new additive migration must be registered and applied before activating upload. Older metadata without an upload request stays valid.

The backend fingerprints original image bytes, declared MIME type and trimmed alt text. Under the existing owner row lock, it first checks whether the same guide has already accepted this request ID. An exact replay returns the stored private asset receipt **before quota evaluation or a new object write**; a different payload, or an asset already pending deletion, returns `409 LEARNING_IMAGE_RETRY_CONFLICT`. An identical replay still passes input validation, decoding and authentication; it is not an untrusted shortcut around sanitization. The database uniqueness constraint adds a second defense against duplicate claims.

The frontend shared `uploadImage` API now sends this request ID as a header. The gated image-upload panel creates an ID for the selected file and alternative text and **reuses it after failed, canceled or ambiguous network attempts**. Selecting another file or changing alt text invalidates that ID, so a genuinely new submission does not claim the previous receipt. The local editor continues to insert only validated guide-matching receipts, and no application route enables uploads.

Source regression tests cover exact replay without a second storage write, conflict on reused IDs, in-progress deletion, required header validation, API request IDs and panel retries. **Tests, migration execution and real integration verification are deferred.**

**Important limitation:** idempotency prevents duplicate *successful retried requests*, not all orphaned assets. A file uploaded once and never inserted into a saved lesson is still unreferenced. Automatic cleanup must respect recoverable content, retention and operator review; the existing durable outbox only covers metadata deletion. Request identities also cease to exist after the metadata record is permanently deleted. Do not enable image uploads until Sharp, migration, generated contracts and proxy/HTTP checks pass.

## Phase 2C5O — Conservative abandoned image retention

**Committed but not executed; no automatic cleanup is enabled.** A manual `LearningAbandonedImageService` identifies assets older than **30 days** that are not pending deletion and have **no** `image` content-block references anywhere in their guide, including in soft-deleted/recoverable steps. Its correlated PostgreSQL `NOT EXISTS` query considers all stored lesson blocks rather than only currently visible ones. The query is ordered and limited to **50 candidates per invocation**.

The default operator audit (`pnpm learning:images:audit`) now reports the bounded eligible candidate count, without exposing storage keys or deleting any images. To explicitly collect eligible assets, an operator must use `LEARNING_IMAGE_RECONCILE_WRITE=true pnpm learning:images:collect-abandoned` after a verified build, migrations, storage backup and review. This invokes the existing owner-locked `LearningImageDeletionService` for **each** candidate: it rechecks current references under the owner lock before marking and unlinking, protecting against a lesson edit made after the candidate scan. A newly referenced or already-deleted candidate is skipped, while storage errors are counted and left for retry through the pending-deletion/outbox mechanisms. The collector never deletes arbitrary untracked files.

The thirty-day policy is deliberately conservative. It does **not** imply the user consented to immediate removal after canceling an upload, and it is not a replacement for explicit delete actions or reviewed retention/backup requirements. The feature remains disabled in the editor. Test sources cover bounded selection, ownership-delegated cleanup, conflicts and failures; the PostgreSQL integration fixture checks that an old image in a soft-deleted lesson stays protected while a similarly old unreferenced image is eligible. **Builds, tests and migrations were not run**.

Before release: validate the correlated SQL and Drizzle query types in a disposable `*_test` database, migration histories, malformed/stale references, restore behavior, quota consumption, backups and operational retention policy. Confirm that manual collection is appropriate for archived and deleted guides before scheduling a job. Unreferenced objects that lack database metadata remain audit-only and are never deleted automatically.

## Phase 2C5P — Consolidated migration catalog preflight

**Source committed, execution deferred:** Added the backend read-only `pnpm learning:images:inspect-schema` command. It requires an explicitly supplied `TEST_DATABASE_URL` whose database name ends in `_test`; it never falls back to `DATABASE_URL`, and it opens a read-only transaction. It inspects live PostgreSQL catalogs for image-asset metadata, request-idempotency columns and unique indexes, the image block enum member, the independent cleanup outbox columns and constraints, and the `AFTER DELETE` cleanup trigger. It returns structured findings and a failing exit status when an expected object is absent. The command does not modify the database, run a migration, or establish that migration history is fully correct.

Run only **after** canonical Drizzle migrations have been generated/registered and a disposable test database has been migrated:

```bash
TEST_DATABASE_URL='postgresql://.../practice_test' pnpm learning:images:inspect-schema
```

This is a concrete addition to the release evidence, **not an upload-activation switch**. It cannot replace full migration/rollback, trigger behavior, native Sharp, multipart proxy, authentication, end-to-end, or browser verification. The script itself was not executed. Release readiness remains blocked by the unpinned Sharp dependency and unverified migration registration, generated API types, private storage and HTTP integration. The editor's image enablement flag remains unset and both feature branches remain unmerged.

## Phase 2C5Q — Dependency and migration consistency groundwork

**Changes committed, verification deliberately not executed.** The backend's independently maintained Drizzle schemas now include the same storage-key format constraint as the SQL cleanup-outbox migration, and both Drizzle and the idempotency SQL migration require upload fingerprints to be lowercase SHA-256 hex when present. The existing five migration sources remain unexecuted. Added the read-only `pnpm learning:images:check-migrations` command to check critical SQL/table schema consistency and the opt-in `pnpm learning:images:check-native` smoke command (requires a compiled backend and installed native Sharp) to exercise PNG/JPEG/WebP normalization, output dimensions, metadata omission and invalid input rejection.

The editor's `uploadImage` callback type now explicitly accepts the **fourth** `requestId` argument, preserving upload retry idempotency through the panel and API boundary; the editor test mock and assertion were updated accordingly.

**Sharp remains absent from the backend dependency manifest and lockfile.** Its native release version must be reviewed and installed with the package manager, e.g. `pnpm add --save-exact sharp@<approved-version>`, committing both real generated dependency files; do not edit a lockfile by hand. The decoder is still disabled. Drizzle migration sources also require canonical registration/generation, `db:check`, and a disposable test database trial. Neither static source checks nor the catalog inspector certify migration history or runtime correctness.

Recommended verification order when the deferred checks are resumed: (1) pin Sharp and regenerate the actual lockfile, (2) reconcile migration history/snapshots using Drizzle and a disposable test database, (3) run backend build and `learning:images:check-native`, (4) execute integration and authorization fixtures, (5) regenerate API types and frontend checks, (6) inspect proxy and filesystem backup/restore, then consider upload activation. **No checks have run, no feature flags changed, and no branch has merged.**

## Phase 2C5R — Migration / dependency finalization audit

**Committed source corrections; finalization is not complete.** The backend image readiness command now inspects the **root pnpm importer** rather than accepting any occurrence of a Sharp version in the lockfile. It requires an exact Sharp dependency in `package.json`, a matching direct importer specifier and resolved version in `pnpm-lock.yaml`, and a package resolution entry. It also detects a missing root importer dependency map. The current backend lockfile has no Sharp entry and its root importer appears to contain only a package-manager declaration; this is an unresolved frozen-install blocker, not evidence that Sharp is installed.

The read-only PostgreSQL image catalog inspector now includes the request-fingerprint format constraint added in Phase 2C5Q. The five image SQL migration files are present on the feature branch, but canonical Drizzle migration metadata/snapshots and actual migration history remain unverified; no generated metadata was invented or committed.

The next steps **require execution**, which is intentionally deferred per the existing instruction: regenerate `pnpm-lock.yaml` with the repo's pinned pnpm release and a reviewed exact Sharp version; ensure `pnpm install --frozen-lockfile` works in the intended Node 26 environment; reconcile the five image migrations using Drizzle Kit's canonical workflow; then run the disposable `*_test` DB catalog check, build, native Sharp fixture, HTTP security, OpenAPI generation, frontend contract checks, and browser tests. Do not set `LEARNING_IMAGE_UPLOAD_ENABLED=true` until those checks pass. No PR or merge has been created.

## Required follow-on before enabling UI

1. Choose a private provider integration with scoped credentials and predictable deletion/retention, and implement server-controlled storage keys.
2. Add authenticated, rate-limited upload and retrieval endpoints with ownership checks and streaming/file-size limits. Ensure MIME is verified from decoded bytes, not the filename or HTTP header.
3. Complete an image block with asset linkage, alt text, safe rendering, duplication/reference rules, and deletion semantics.
4. Design an exact JSON export/import behavior: either export portable image bytes with integrity verification and remapping, or fail explicitly with a clear unsupported-media message. Do not silently drop media or copy another guide's private asset references.
5. Handle authorization for archived/deleted guides, access revocation, unreferenced assets, provider cleanup retries, backfills and observability.
6. Generate a canonical Drizzle snapshot and OpenAPI/client declarations; run database migrations, typechecks, unit/integration tests, browser accessibility and security acceptance.

**No first-class image block or upload endpoint exists in this slice.** The portable JSON schema still rejects non-empty `mediaManifest` entries; this is intentional until actual portable asset round-tripping works. The schema and migration are currently authored, not executed.

No PR/merge to `main` has been made.
