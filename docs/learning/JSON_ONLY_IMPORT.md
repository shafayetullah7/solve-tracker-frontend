# Study-guide import: portable JSON only

The Practice study-guide import page accepts:
- A `.json` file containing a **portable JSON v1** study guide.
- The same JSON pasted into the source editor.

It no longer offers Markdown or plain-text imports or a Markdown import sample. Import previews still validate parent/child relationships, allowed blocks, supported assessments and source limits before creating a private guide. The **Copy JSON example** action provides a full sample.

This change is intentionally limited to **creating a guide from an import**. Rich Markdown is still usable inside reading blocks, code and callouts. The backend's existing optional Markdown export remains available; export is not an import path. Historical database enum values are retained for backward-compatible storage.

Related backend branch: `security/phase-3-input-validation`. This frontend branch is `security/phase-3-rich-content-xss`. No merge/deployment has been performed.
