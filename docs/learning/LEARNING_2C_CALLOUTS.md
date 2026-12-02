# Phase 2C1 — Native callout blocks

Implementation branches: `feature/learning-experience` (backend and frontend).

## Scope

A learner can author and study a first-class **callout** block for a note, tip, or warning. This is a deliberately narrow advanced-content slice; mathematical equations, diagrams and media remain separate work.

| Contract field | Required | Accepted values / length |
|---|---|---|
| `type` | Yes | `callout` |
| `payload.tone` | Yes | `note`, `tip`, `warning` |
| `payload.title` | Yes | string up to 160 characters |
| `payload.body` | Yes | Markdown text up to 64,000 characters |
| `schemaVersion` on stored response | Yes | 1 |

The backend validates the payload with a strict Zod schema and preserves title/body text without injecting or evaluating HTML. PostgreSQL stores `callout` as an additional value of the existing `learning_block_type` enum. No other block tables or existing content are replaced. `learning_blocks` retains the existing content revision and ownership protections.

### Presentation and editing

- In the editor, **+ callout** inserts a note with an editable tone, title and Markdown body. Blocks can be reordered, deleted and saved through the existing revision-aware flow.
- The draft preview and study view share the same `CalloutBlock` component and safe `ReadingMarkup` renderer. Raw HTML remains literal text.
- Callout regions are named by both tone and heading (for example, `Warning Borrowing caution`); each instance uses its own IDs. Tone is shown in text as well as by a left-border accent, so colour alone never communicates severity.
- Unknown tones, malformed fields, extra attributes and future schema versions remain write-blocked by the editor's content safety checks.

### Portability

- **JSON portable v1:** callout types and all three payload fields are included in the existing block schema and survive export/import. Guides can be duplicated through the existing portable JSON path.
- **Markdown:** export renders a readable `> [!WARNING] Title` (or NOTE/TIP) admonition. Markdown is **lossy**: importing this Markdown does not necessarily restore the original callout type. Use JSON for lossless structure and metadata. The Markdown importer does not execute source HTML.
- Assessment-reference portability remains unsupported (existing explicit failure behavior is preserved).

### Deployment and verification

- Apply the backend migration `20261129173500_learning_callout` before enabling the updated frontend to submit callout blocks. The migration adds a PostgreSQL enum value.
- Keep the backend OpenAPI snapshot and the frontend generated API type declaration in sync.
- Backend CI must pass Drizzle checks, OpenAPI contract, validation/unit tests and PostgreSQL/HTTP readback and portability assertions.
- Frontend CI must pass type checks, callout renderer/editor tests and live frontend/backend PostgreSQL acceptance.
- Automated component assertions cover typed callout accessible names, distinct label IDs for multiple callouts, tone presentation, and editor preview content.
- Manual browser acceptance remains outstanding: keyboard navigation, live screen-reader behavior, narrow layouts, theme contrast, existing content compatibility, and stale-save recovery. Automated component tests alone do not establish browser accessibility.

No PR or merge into `main` is necessary for development. Later Phase 2C slices should consider math and diagrams separately with their own validated schemas.
