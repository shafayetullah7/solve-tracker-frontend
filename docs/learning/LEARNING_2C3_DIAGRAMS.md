# Phase 2C3A — Structured diagram foundation

Status: **Phase 2C3B integration authored**, but execution and acceptance are deferred. Diagrams now have a backend block type, migration, API contract, portability, editor and study renderer.

## Representation

We use a bounded, structured graph rather than executing Mermaid, PlantUML, SVG or HTML supplied by an author:

- `title`: 1–160 characters
- `nodes`: 1–40 items with unique stable IDs, text labels (max 80 characters), positions on a fixed 1000×1000 canvas, and `box`, `decision`, or `terminal` shapes
- `edges`: up to 80 directed relationships between existing node IDs, with optional labels (max 48 characters)
- No author-supplied executable content, URLs, HTML, SVG markup, rich style strings, macros or resource loading

The backend Zod contract rejects duplicate IDs, orphaned/self edges, unknown attributes, unsupported shapes and out-of-range coordinates. The frontend independently validates the same shape before it may be interpreted as a saved block.

## Preview

`DiagramPreview.tsx` constructs SVG only from fixed JSX elements and escaped text nodes; no `innerHTML`, user-supplied XML, external images or script evaluation. It also exposes a readable node/edge listing as a text alternative.

The preview and editor have **simple straight center-to-center edges**, bounded coordinate inputs, and truncated labels in the visual. They lack auto-layout, edge routing and polished text wrapping. The accessible node/edge list retains full labels. These limits should be revisited before general-purpose diagram authoring is promoted.

## Next development slice

1. **Authored:** register `diagram` in PostgreSQL and block request/response types, with an additive migration.
2. **Authored:** preserve structured graphs in portable JSON; Markdown exports readable node and connection lists, losing graph coordinates and typed editability on reimport.
3. **Partially authored:** OpenAPI snapshot and frontend declaration manually aligned, and unknown-block write protection added. Canonical regeneration/checks remain deferred.
4. **Authored:** node and edge editing, live SVG preview, study rendering, revision-aware save/recovery, and invalid-graph save blocking.
5. **Outstanding:** run and expand JSON import/duplicate tests, build checks, browser accessibility and layout review.

## Deferred verification

Per the current development decision, repository builds, Drizzle migration execution, full automated suites, live PostgreSQL readback, E2E testing, browser accessibility, and CI confirmation remain deferred. This does **not** imply that those checks passed. Run them before release or merge to `main`.

Development branch: `feature/learning-experience` in both repositories.
