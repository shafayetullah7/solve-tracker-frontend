# Study Guides — Original-scope checkpoint after content-copy work

Status: **Source-level checkpoint; not a passing acceptance review.** This lists confirmed implementation paths and known gaps, not features certified for release. Comprehensive verification was explicitly deferred.

## Confirmed authored work (not yet fully tested)

- Guide and step operations, arbitrary-depth tree, progress tracking, portability, and a content editor have existing implementation paths.
- The content editor has insertion, Up/Down reordering, removal, and now **Duplicate** for individual content blocks.
- Subtree copy now duplicates authored blocks as well as descendant nodes. Private learner responses, histories, and assessment attempts are not copied.
- Rich content slices exist for text, code, callouts, math, structured diagrams, hands-on activities, checklists, links and problem references.
- Activity responses support a private saved draft, revision checks, limited history viewing, explicit restore-as-new-version, and revision-checked deletion.

## Current slice: individual block duplication

`duplicateLearningBlock` creates a structurally independent copy. It regenerates the activity UUID so the copy cannot inherit response drafts; regenerates checklist item IDs; preserves a diagram's *internal* node and edge references while copying graph objects; and copies the other typed payloads without sharing mutable references. The editor inserts the copy immediately below its source and refuses to exceed the 200-block limit. Tests cover reading and activity duplication in the editor, and individual identity/payload behaviors.

## Next slice: legacy activity compatibility

Existing activity blocks authored before the response feature can lack `activityId`. They remain readable and editable. Rather than silently changing their identity when opened, the content editor shows **Enable learner responses** on legacy activities only. The action assigns a new UUID, leaves the title, Markdown instructions, outcome and estimate unchanged, and requires the normal content save before responses become available. The study view explains the missing response editor and directs the author to the upgrade action.

A pure helper and editor regression tests were added to check identity uniqueness, no mutation of original content, preserving an already-assigned ID, and explicit save behavior. These tests are authored but not executed.

**Safety:** This feature does not migrate private draft history, because legacy activities had no stable identity for responses. Invalid activities remain blocked by the existing content guards. Concurrent saves still use normal content revisions and may produce an expected conflict. Enabling responses on multiple activities requires separate unique IDs.

## Portable JSON hierarchy validation hardening

The portable guide schema now rejects duplicate curriculum `localKey` values, missing parent references, self-parenting and cyclic ancestry during import preview normalization. Validation accepts out-of-order parent declarations and uses an iterative traversal to support deeply nested curricula. This guards the importer's local-key-to-UUID mapping from ambiguous or invalid structures **before any preview or guide insert**.

A focused schema suite covers duplicate keys, missing references, self/cyclic links, out-of-order parents and 1,200-level ancestry. The PostgreSQL integration fixture checks malformed JSON through the portability service boundary (bypassing the HTTP rate limiter) and asserts a validation error before preview storage. None of these tests has been executed under the agreed deferred-check policy.

## Media manifest integrity boundary

Portable JSON v1 currently has no first-class image/file block, asset upload API, media storage import or asset-ID remapping. Previously the parser accepted nonempty `mediaManifest` arrays while the importer ignored them and export always returned `[]`. That allowed a successful-looking import to silently discard asset metadata.

The portable guide schema now accepts omitted or **empty** manifests for backwards compatibility, but rejects every nonempty manifest instead of pretending media was imported. Validation fails during JSON preview normalization, before a preview is persisted or a guide created. Focused schema tests and service-boundary integration assertions cover both `missing: true` and declared-present manifest entries. Tests are authored but remain unexecuted.

A future media implementation must introduce an explicit asset model and ownership, MIME/content validation, storage lifecycle, portable asset manifest mapping, and export semantics. It must replace this restriction only when assets can genuinely round-trip; remote link blocks are not media assets.

## Next gaps to prioritize before feature expansion

1. **Verification baseline:** canonical Drizzle migrations/snapshots, generated OpenAPI/client contracts, TypeScript checks, regression tests, database integration, browser accessibility, and CI. These are accumulated debt, not assumed to pass.
2. **Existing content consistency:** legacy activities now have an explicit author-controlled ID upgrade, but end-to-end verification remains outstanding; check imports and copied links/assessments under real database constraints.
3. **Authoring and recovery:** verify draft protection, block reordering, duplications, guide/node restoration and unusual invalid-content cases together.
4. **Scope still requiring planning:** first-class image/media content with secure ingestion, import/export behavior for assets, and any explicit learner-submission/grading workflow. Do not invent external file embedding or execute arbitrary rich content.
5. **Release readiness:** manual walkthrough of private study and editing modes, backups/retention, unauthorized access, mobile ergonomics and failure recovery.

No PR or merge to `main` was created as part of this checkpoint.
