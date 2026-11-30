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

## Next gaps to prioritize before feature expansion

1. **Verification baseline:** canonical Drizzle migrations/snapshots, generated OpenAPI/client contracts, TypeScript checks, regression tests, database integration, browser accessibility, and CI. These are accumulated debt, not assumed to pass.
2. **Existing content consistency:** ensure older activities without stable IDs have a safe upgrade path before expecting learner drafts; check imports and copied links/assessments under real database constraints.
3. **Authoring and recovery:** verify draft protection, block reordering, duplications, guide/node restoration and unusual invalid-content cases together.
4. **Scope still requiring planning:** first-class image/media content with secure ingestion, import/export behavior for assets, and any explicit learner-submission/grading workflow. Do not invent external file embedding or execute arbitrary rich content.
5. **Release readiness:** manual walkthrough of private study and editing modes, backups/retention, unauthorized access, mobile ergonomics and failure recovery.

No PR or merge to `main` was created as part of this checkpoint.
