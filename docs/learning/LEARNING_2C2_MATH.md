# Phase 2C2 — Mathematical content implementation contract

Status: **source contract and isolated MathML preview implemented**, not enabled in either editor or study mode.

The backend feature branch contains a standalone strict `mathPayloadSchema` and unit tests. The frontend feature branch now also contains `math-subset.ts`, `MathPreview.tsx`, and isolated parser/component tests. The preview uses a strictly limited TeX-to-native-MathML AST, with a literal source fallback for unsupported expressions. These are deliberately **not** connected to the learning block discriminated union or user-visible editor yet. No database migration, API snapshot, generated client, or user-visible editor action is changed in this step.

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
2. Register `Math` in the backend block enum, request schema and persisted normalization. Add an additive Drizzle PostgreSQL enum migration with matching snapshot; do not alter existing block values.
3. Add strict portable JSON support, and an explicitly documented lossy or lossless Markdown strategy. Preserve guides with old content and reject unknown future formats safely.
4. Export and check backend OpenAPI, regenerate frontend API types. Confirm both branches use the same contract.
5. Enable math insertion, editing, safe preview and read-only study rendering. Keep revision-aware save/recovery and unsupported-block write protection.
6. Run backend validation, Drizzle checks, API contract tests, frontend typecheck, unit tests, production build, live PostgreSQL acceptance and browser manual checks before declaring 2C2 complete.

No PR or merge into `main` is needed to develop on the feature branches.

## Not included

No arbitrary HTML, MathJax scripts authored by users, external TeX packages, image-generated equations, diagrams, user-defined unrestricted macros, or remote assets.
