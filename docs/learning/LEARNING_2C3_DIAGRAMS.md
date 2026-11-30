# Phase 2C3A — Structured diagram foundation

Status: **backend payload contract, isolated frontend renderer, and unit tests authored**. Diagram blocks are **not yet persisted or available in the editor/study view**.

## Representation

We use a bounded, structured graph rather than executing Mermaid, PlantUML, SVG or HTML supplied by an author:

- `title`: 1–160 characters
- `nodes`: 1–40 items with unique stable IDs, text labels (max 80 characters), positions on a fixed 1000×1000 canvas, and `box`, `decision`, or `terminal` shapes
- `edges`: up to 80 directed relationships between existing node IDs, with optional labels (max 48 characters)
- No author-supplied executable content, URLs, HTML, SVG markup, rich style strings, macros or resource loading

The backend Zod contract rejects duplicate IDs, orphaned/self edges, unknown attributes, unsupported shapes and out-of-range coordinates. The frontend independently validates the same shape before it may be interpreted as a saved block.

## Preview

`DiagramPreview.tsx` constructs SVG only from fixed JSX elements and escaped text nodes; no `innerHTML`, user-supplied XML, external images or script evaluation. It also exposes a readable node/edge listing as a text alternative.

This first preview has **simple straight center-to-center edges**, not full auto-layout, edge routing or polished node label wrapping. It is suitable for a foundation, not yet a finished general-purpose diagram editor.

## Next development slice

1. Register `diagram` in PostgreSQL and block request/response types, with an additive migration.
2. Preserve structured graphs in portable JSON. Markdown export must preserve a readable fallback instead of dropping content, with lossiness disclosed.
3. Update canonical OpenAPI and regenerate frontend types; preserve unknown-block write protection.
4. Add node/edge authoring controls, preview and study rendering; reuse existing revision-aware save/recovery.
5. Add JSON/import/duplicate regression coverage and complete browser accessibility and layout review.

## Deferred verification

Per the current development decision, repository builds, Drizzle migration execution, full automated suites, live PostgreSQL readback, E2E testing, browser accessibility, and CI confirmation remain deferred. This does **not** imply that those checks passed. Run them before release or merge to `main`.

Development branch: `feature/learning-experience` in both repositories.
