# Phase 2C2 — Mathematical content implementation contract

Status: **backend persistence contract and migration authored; frontend math editing, preview, study rendering, and safety guards committed**. Not yet verified or deployment-ready.

The backend feature branch contains a standalone strict `mathPayloadSchema` and unit tests. The frontend feature branch now also contains `math-subset.ts`, `MathPreview.tsx`, and isolated parser/component tests. The preview uses a strictly limited TeX-to-native-MathML AST, with a literal source fallback for unsupported expressions. The backend now registers math in its block-type enum, strict write schema, normalization and portable JSON schema, and provides an additive PostgreSQL enum migration. Markdown export retains TeX as a fenced `tex` code block, so Markdown import is intentionally lossy for math metadata; JSON export/import is the structured route. The frontend now includes math insertion, editable mode/source/caption, immediate preview, study-mode MathML rendering, and read-modify-write protection for malformed stored payloads. A targeted frontend generated declaration has been updated manually to match the intended backend schema; it **must** be replaced by the canonical generated result after backend OpenAPI export. End-to-end checks remain required before release.

## Intended supported block

- `type: "math"`, `schemaVersion: 1`
- `payload.mode`: `inline` or `display`
- `payload.source`: original TeX source, 1–8,000 characters, not whitespace-only; reject non-printing control characters
- `payload.caption`: optional plain-text caption, up to 240 characters
- Strictly reject extra fields including author-provided HTML, SVG, URLs or pre-rendered markup.

## Security and accessibility

The initial isolated preview uses an internal *limited* source-to-typed-MathML parser, avoiding a dependency and unsafe HTML entirely. It only accepts common variables, operators, grouping, fractions, roots, Greek symbols, superscripts and subscripts. It does **not** claim full TeX support; unsupported source is shown literally. If replacing it with a full-featured third-party renderer later, pin and audit that dependency and disable URL/HTML trust. Render into the application component tree; never use `innerHTML` with raw author content. Verify that unsupported commands, malformed expressions, oversized input, macros, `\\href` and `\\html*` do not execute scripts, load external resources or break the page. A validator of source length and shape **is not** a safe TeX renderer.

Preserve the original TeX source and provide an accessible copy/source fallback. Equations should have a meaningful label derived from caption or a generic equation label. Screen-reader output, keyboard selection, overflow on narrow screens and zoom must be manually tested.

## Integration order (a single coordinated feature)

1. **Implemented as an isolated first slice:** restricted MathML AST renderer, limited parser, and tests for unsupported commands, malicious payloads, complexity bounds and labels. Browser-native MathML compatibility and accessibility remain unverified.
2. **Authored; pending execution:** register `Math` in the backend block enum, request schema and persisted normalization, with additive Drizzle enum migration and snapshot. Test the migration against a disposable PostgreSQL database before deployment.
3. **Authored; pending execution:** strict portable JSON and lossless source preservation in lossy Markdown `tex` fences. Test guide duplicate, export/re-import, and compatibility with existing guides.
4. **Outstanding:** regenerate and check backend OpenAPI and regenerate frontend API types using the canonical scripts (the currently committed type declaration is a temporary alignment). Confirm both branches use the same contract.
5. **Authored; pending test execution:** math insertion, editing, safe preview and read-only study rendering with revision-aware save/recovery and unsupported-block write protection.
6. Run backend validation, Drizzle checks, API contract tests, frontend typecheck, unit tests, production build, live PostgreSQL acceptance and browser manual checks before declaring 2C2 complete.

No PR or merge into `main` is needed to develop on the feature branches.

## Save verification stabilization

The frontend read-after-write verifier now accounts for both `math` and `callout` payloads. It also checks reading Markdown byte-for-byte, matching backend normalization rather than stripping or trimming text. Regression tests cover successful math/callout verification, differing equations, and preserved angle-bracket source. These assertions have been committed but are **not yet confirmed passing in CI**.

## Phase 2C2 PostgreSQL integration acceptance

The backend `scripts/test-learning-integration.mjs` now contains math-specific HTTP/PostgreSQL assertions. It runs Drizzle migrations twice on a dedicated `*_test` database, checks the PostgreSQL enum contains `math`, and exercises math saving beside existing text, code, and callout blocks. Checks cover immutable readback, idempotent replay, stale revision rejection, malformed request rejection without data loss, portable JSON export/import, Markdown source retention, and guide duplication.

**Execution remains outstanding:** these assertions are committed, not yet run in this session. The feature-branch backend workflow already calls this integration script. A successful workflow and actual PostgreSQL execution are required before marking this acceptance complete. No production migration has been applied.

## Not included

No arbitrary HTML, MathJax scripts authored by users, external TeX packages, image-generated equations, diagrams, user-defined unrestricted macros, or remote assets.
