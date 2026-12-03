# Phase 3 — Editor responsiveness (targeted optimization)

## Motivation

Phase 0 established that editing large documents has a measurable cost: on a simple 20→200 text-block fixture, the DOM grew from 631 to 4,051 elements and median used JavaScript heap rose from ~20 MB to ~44 MB. Synthetic input-event dispatch remained small (~0.3→1.1 ms median), so that baseline **did not justify** redesigning the editor, introducing virtualization, or changing its save/recovery model.

Source review found another avoidable cost: before every autosave and for every changed block, `NodeContentEditor` serializes the **entire** draft to a JSON string, then serializes it a second time when saving; validation functions also scan all blocks independently when read by several consumers.

## Implementation

- Added a small, component-scoped, weak-keyed serializer for immutable draft blocks. It caches each block's JSON encoding by its object identity and rejoins them in array order. The result is identical to `JSON.stringify(blocks)` for supported draft objects, including reordering, duplication, and deletion. A changed block gets a new object via existing immutable update handlers, so only that block needs JSON serialization on an edit.
- The saved/attempted snapshot strings and unsaved-change safeguards remain unchanged; `save()` now reuses the current snapshot string instead of encoding the whole draft again.
- Changed the existing invalid math, activity, diagram, and image validation computations into Solid memos. They only recalculate on draft changes rather than re-running whenever an effect or button reads them.
- Did **not** change the editor's DOM structure, block UI, saved content schema, autosave debounce, retry behavior, or server interaction.
- New unit tests check byte-for-byte snapshot equivalence, reordering and duplicate blocks, reverted edits, and that editing one block in a 200-block draft adds only one JSON.stringify call for blocks (rather than 200).

## Safety constraints

**Immutability is required**: existing handlers must replace edited draft block objects rather than mutate objects in place. This is already how the component updates blocks. The weak cache does not retain removed blocks. The original `JSON.stringify` behavior is preserved for copying a draft with indentation, and the data sent to `onSave` remains the same draft object array.

There is **no claim of measured LCP/INP improvement** until the Phase 0 20/100/200-block browser fixture has been rerun under comparable conditions. Reduced per-edit serialization is supported by deterministic unit tests, not yet an observed real-device speedup.

## Verification criteria

- TypeScript, lint, 100% existing unit tests and production build pass.
- Real Chrome/editor acceptance and live PostgreSQL integration pass.
- No change in dirty, save, failed-save recovery, navigation/unload guards, or malformed-content safety.
- Compare Phase 0 editor performance against a new run if a significant real-world benefit needs quantification.

If no UI lag is measured in representative mixed-block documents, stop here. Avoid speculative virtualization or rewriting editor state management.
