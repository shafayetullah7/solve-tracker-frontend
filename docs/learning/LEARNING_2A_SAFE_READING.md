# Phase 2A — Safe formatted reading content

Status: implemented on `feature/learning-experience`; verify the latest CI and browser smoke before acceptance.

## Purpose

Provide a safe, usable formatted reading experience using the existing `text` block payload (`{ body: string }`). The same renderer is used for saved study blocks and unsaved author-preview blocks. Existing flat/plain text remains readable. There is **no migration**, new dependency, or API contract change in this slice.

## Implemented scope

- Plain paragraphs and line breaks
- Markdown headings, rendered beneath the study step's page heading
- Basic bold, italic and inline code
- Single-level ordered/unordered lists
- Block quotes and horizontal rules
- Simple Markdown tables, rendered semantically with local horizontal overflow (up to 16 columns)
- Backtick/tilde fenced code, including code with heading-like lines
- External HTTP(S) links only; reject credentials and unsupported URL schemes
- Literal/unrecognized Markdown remains text; no HTML injection or `innerHTML`
- Reading text field documents the supported syntax; its draft preview uses the same renderer

## Boundaries (do not claim these work yet)

This is **not** a full CommonMark, GFM or visual WYSIWYG editor. Nested list semantics, complex inline nesting, HTML, math, diagrams, image/video/file uploads, callouts, footnotes and syntax highlighting are not implemented. Tables need a simple header and delimiter row. Unexpected or unsupported syntax remains literal.

The backend currently sanitizes text blocks by stripping HTML-like tags. That means literal angle-bracket expressions in a *saved text block* may be lost (for example some code/generic syntax): keep code in the dedicated `code` block until we finalize the rich-text storage and sanitization contract. Renderer safety alone does not fix this data-fidelity limitation.

We intentionally did **not** add a third-party editor/parser dependency until compatibility with Solid 2 RC and the format contract are agreed. Raw HTML and unchecked links must never be rendered as executable content.

## Verification

- Unit tests: typed Markdown parsing, safe external links, HTML inertness, code fences, table shape and plain text backward compatibility.
- Component tests: reader semantics and safe URL policy.
- Draft-editor test: formatted content visible before save.
- Existing frontend tests and production build, and separate live frontend/backend HTTP acceptance, should continue to pass.
- Manual browser acceptance (not automated here): both themes, 360/768/1440 widths, 200% zoom, keyboard links, long code/table overflow, editor draft preview versus saved study view.

## Next implementation slices

- **2B:** settle long-term rich content schema/normalization, lossless text and import contract, and editing/formatting controls with tests
- **2C:** add advanced structured learning blocks (math, callouts, diagrams, richer tables) one registry/schema addition at a time
- **2D:** add private image/file/media support only after authentication, authorized delivery, deletion and quota architecture are reviewed
- **2E:** keyboard UX, accessibility, responsive deep-content reader and full browser acceptance

Do not merge into `main` until the release milestone and outstanding manual browser gate are satisfied.
