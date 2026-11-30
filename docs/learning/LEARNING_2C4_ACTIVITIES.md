# Study Guides — Hands-on activity blocks (initial slice)

Status: **Backend persistence contract and migration, frontend authoring and study rendering, and focused tests committed. Full execution/acceptance deferred.**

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

## Next slice

Add portable JSON/guide-copy PostgreSQL regression coverage and verify read-after-write in integration. Later work can support an explicit learner attempt/response workflow, but should not conflate that with step completion or grading.

## Deferred verification debt

As agreed, the following were **not executed here**: TypeScript check, lint, unit tests, build, canonical API generation, Drizzle migration, PostgreSQL integration, browser/a11y review and CI workflows. The generated frontend declaration and backend OpenAPI snapshot were manually aligned pending canonical regeneration. No PR/merge to `main` was created.
