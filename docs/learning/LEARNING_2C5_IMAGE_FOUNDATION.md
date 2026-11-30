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

## Required follow-on before enabling UI

1. Choose a private provider integration with scoped credentials and predictable deletion/retention, and implement server-controlled storage keys.
2. Add authenticated, rate-limited upload and retrieval endpoints with ownership checks and streaming/file-size limits. Ensure MIME is verified from decoded bytes, not the filename or HTTP header.
3. Complete an image block with asset linkage, alt text, safe rendering, duplication/reference rules, and deletion semantics.
4. Design an exact JSON export/import behavior: either export portable image bytes with integrity verification and remapping, or fail explicitly with a clear unsupported-media message. Do not silently drop media or copy another guide's private asset references.
5. Handle authorization for archived/deleted guides, access revocation, unreferenced assets, provider cleanup retries, backfills and observability.
6. Generate a canonical Drizzle snapshot and OpenAPI/client declarations; run database migrations, typechecks, unit/integration tests, browser accessibility and security acceptance.

**No first-class image block or upload endpoint exists in this slice.** The portable JSON schema still rejects non-empty `mediaManifest` entries; this is intentional until actual portable asset round-tripping works. The schema and migration are currently authored, not executed.

No PR/merge to `main` has been made.
