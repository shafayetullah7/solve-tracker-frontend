# Phase 2C3 — Structured diagrams

Status: **Phase 2C3E portability and lifecycle coverage committed**; execution and acceptance remain deferred. Diagrams have a backend block type, migration, API contract, portability, editor and study renderer.

## Representation

We use a bounded, structured graph rather than executing Mermaid, PlantUML, SVG or HTML supplied by an author:

- `title`: 1–160 characters
- `nodes`: 1–40 items with unique stable IDs, text labels (max 80 characters), positions on a fixed 1000×1000 canvas, and `box`, `decision`, or `terminal` shapes
- `edges`: up to 80 directed relationships between existing node IDs, with optional labels (max 48 characters)
- No author-supplied executable content, URLs, HTML, SVG markup, rich style strings, macros or resource loading

The backend Zod contract rejects duplicate IDs, orphaned/self edges, unknown attributes, unsupported shapes and out-of-range coordinates. The frontend independently validates the same shape before it may be interpreted as a saved block.

## Preview

`DiagramPreview.tsx` constructs SVG only from fixed JSX elements and escaped text nodes; no `innerHTML`, user-supplied XML, external images or script evaluation. It also exposes a readable node/edge listing as a text alternative.

Phase 2C3C adds a deterministic **Auto arrange** action that groups directed graph steps into tiers without changing node IDs or connections, and shifts connectors from shape centers to approximate boundaries so arrows do not cut through labels. Newly added connections prefer unused directed node pairs. The accessible node/edge list retains full labels.

This is **not** a professional graph layout engine: cycles and dense graphs have simple fallback placement, nodes may overlap in crowded tiers, line routing does not avoid other nodes or existing edges, rounded-terminal intersections are approximate, and long SVG labels are still truncated. These limitations should be addressed as needed before release.

## Phase 2C3D — Diagram readability and connection editing

- SVG node labels now wrap across at most three centered lines instead of always truncating after one line. Decision diamonds use narrower line lengths; the complete author text remains available in the accessible node/edge listing.
- New connector creation and endpoint editing reject self-references, unknown endpoints and duplicate directed pairs without silently corrupting the diagram. Ineligible endpoint choices are disabled in the editor.
- The editor detects likely overlapping nodes and displays a placement warning, without rewriting the author's saved coordinates. Auto arrange remains available.
- Targeted tests cover long labels, diagram previews, endpoint changes, duplicate/self-links, graph crowding and safe fallback behavior.

These are **incremental ergonomics**, not full edge routing or collision elimination. Crowded diagrams may still need manual coordinate changes; labels of arbitrary length are shortened in the SVG view only.

## Next development slice

1. **Authored:** register `diagram` in PostgreSQL and block request/response types, with an additive migration.
2. **Authored:** preserve structured graphs in portable JSON; Markdown exports readable node and connection lists, losing graph coordinates and typed editability on reimport.
3. **Partially authored:** OpenAPI snapshot and frontend declaration manually aligned, and unknown-block write protection added. Canonical regeneration/checks remain deferred.
4. **Authored:** node and edge editing, live SVG preview, study rendering, revision-aware save/recovery, and invalid-graph save blocking.
5. **Phase 2C3C authored:** deterministic bounded arrangement, boundary connector geometry, and focused regression tests; no full auto-routing or collision avoidance.
6. **Outstanding:** run and expand JSON import/duplicate tests, build checks, browser accessibility and layout review.

## Phase 2C3E — Portability and lifecycle

The existing PostgreSQL/HTTP learning integration script now includes a structured diagram alongside reading, callout, code and math content. Added assertions cover:

- PostgreSQL save/readback preserving the full graph, stable embedded IDs, ordered edges, coordinates, shape types and schema version
- Idempotent save replay and stale-revision conflict rejection
- Rejection of duplicate node IDs, dangling/self edges, unknown SVG markup and invalid coordinates, with no persisted revision change
- Portable JSON export and import round-trip through the existing mutation repository; guide step IDs are remapped while embedded graph IDs remain stable
- Guide duplication into a distinct guide with the same graph
- Markdown export retaining a readable node/connection listing

The Markdown exporter now flattens embedded newlines in diagram node and connection labels to keep them from being parsed as new curriculum headings on reimport. A dedicated unit regression covers this structural-injection case. Markdown remains intentionally **lossy** (diagram shapes and coordinates are retained in portable JSON, not Markdown).

These tests are **authored, not executed**. Canonical API regeneration, database migration execution, automated suites and live browser acceptance are still deferred.

## Deferred verification

Per the current development decision, repository builds, Drizzle migration execution, full automated suites, live PostgreSQL readback, E2E testing, browser accessibility, and CI confirmation remain deferred. This does **not** imply that those checks passed. Run them before release or merge to `main`.

Development branch: `feature/learning-experience` in both repositories.
