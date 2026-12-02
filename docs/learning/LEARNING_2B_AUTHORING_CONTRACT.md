# Phase 2B — Lossless lesson source and formatting controls

Implementation branch: `feature/learning-experience` in backend and frontend.

## Data contract

- `text` blocks continue to use the existing version 1 shape, `{ type: "text", payload: { body: string } }`.
- `body` is **author-supplied plain-text/Markdown source**, not HTML. A maximum of 64,000 characters is enforced by the backend schema.
- Backend normalization no longer strips angle-bracket expressions or trims whitespace from text blocks. Code examples such as `Option<T>` or literal `<script>` remain unchanged on save/read, and through supported JSON export/import.
- Rendering is performed on the client through typed Markdown tokens and Solid text bindings; it does not inject `innerHTML` or execute raw HTML. External Markdown links allow HTTP(S) only.
- Link labels, checklist labels and URLs **retain their existing independent validation and normalization**. This change must not be generalized to other user-supplied fields.
- Existing saved text that was previously stripped cannot be reconstructed automatically. The change prevents *future* loss; it is not a historical data repair.

## Authoring controls

The visual editor keeps an accessible textarea as the canonical source editor. A small toolbar transforms selected Markdown source (bold, italics, headings, lists, block quotes, inline code, links) and returns focus/selection to the textarea for continued editing. No browser `contentEditable`, arbitrary HTML, markdown-to-HTML injection, or incompatible editor dependency is introduced.

The same safe renderer displays saved text and the unsaved-draft preview. All editor save/retry, idempotency, revision checks and author recovery behavior from Phase 1 remain in place. A formatting operation cannot exceed the text block's 64,000-character limit.

## Non-goals

This is not full CommonMark or a WYSIWYG editor. Complex nested Markdown, attachments, figures, equations, multimedia, callouts, collaborative cursors, and undo history are out of scope. Visual selection/caret behavior, keyboard navigation and the formatting toolbar's focus behavior still require manual browser QA.

## Required verification

- Backend unit tests: preserve source exactness, whitespace, literal script tags and Rust generic syntax.
- Backend PostgreSQL/HTTP integration: readback remains byte-for-byte equal to submitted content; stale-revision and replay protections remain intact.
- Frontend unit tests: selection transformations, code, headings, multiline list formatting and placeholders.
- Frontend component tests: formatting button changes preview and saved source.
- Cross-stack HTTP test: persists and rereads Rust generic and literal markup source using both production builds and the frontend same-origin proxy.
- Existing authentication, privacy, data-rights, build and SSR gates must pass.
- Manual browser review: light/dark themes; keyboard-only selection and toolbar activation; textareas with multiple blocks, narrow viewports, 200% zoom, long source, and two-tab save conflicts.

Do not merge either feature branch into `main` before release acceptance.
