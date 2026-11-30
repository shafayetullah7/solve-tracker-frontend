# Study Guides — Phase 2C5A: Image asset foundation

Status: **Backend policy, metadata schema, migration, and unit-test source committed. No upload or image display enabled. Not verified.**

## Architecture decision

Use **guide-scoped private image assets**, not arbitrary external URLs or public file buckets. Each stored asset must belong to a guide; authorized readers must prove guide ownership before obtaining its contents. Provider object keys are server-only. A future image block should reference an `assetId` and descriptive alt text, never a raw storage key.

The initial PostgreSQL table `learning_image_assets` contains its ID, guide ID, private storage key, MIME type, byte count, SHA-256, decoded width/height, required alt text and creation time. Its guide foreign key cascades on permanent guide removal. A provider-side object deletion/reconciliation mechanism is still required to avoid leaving storage objects behind.

## First-pass admission policy

Only PNG, JPEG and WebP are eligible, with a compressed-size limit of **5 MiB**, maximum **8192 × 8192** decoded dimensions, and required nonblank alt text (up to 500 characters). SVG and other active/vector formats are excluded. A signature check rejects mismatched declared types before decoding. **The current signature check is not proof of a valid image**: a future upload endpoint must use a trusted decoder to validate the whole file, verify actual dimensions and resource limits, reject decompression bombs and dangerous metadata, re-encode to safe output, and compute the SHA-256 itself. Never trust client-supplied dimensions or hashes.

## Required follow-on before enabling UI

1. Choose a private provider integration with scoped credentials and predictable deletion/retention, and implement server-controlled storage keys.
2. Add authenticated, rate-limited upload and retrieval endpoints with ownership checks and streaming/file-size limits. Ensure MIME is verified from decoded bytes, not the filename or HTTP header.
3. Complete an image block with asset linkage, alt text, safe rendering, duplication/reference rules, and deletion semantics.
4. Design an exact JSON export/import behavior: either export portable image bytes with integrity verification and remapping, or fail explicitly with a clear unsupported-media message. Do not silently drop media or copy another guide's private asset references.
5. Handle authorization for archived/deleted guides, access revocation, unreferenced assets, provider cleanup retries, backfills and observability.
6. Generate a canonical Drizzle snapshot and OpenAPI/client declarations; run database migrations, typechecks, unit/integration tests, browser accessibility and security acceptance.

**No first-class image block or upload endpoint exists in this slice.** The portable JSON schema still rejects non-empty `mediaManifest` entries; this is intentional until actual portable asset round-tripping works. The schema and migration are currently authored, not executed.

No PR/merge to `main` has been made.
