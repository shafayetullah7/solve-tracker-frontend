import type { ContentBlock, ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type DraftBlock = ReplaceNodeContentInput["blocks"][number];

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return "{" + Object.keys(record).filter((key) => record[key] !== undefined).sort().map((key) => JSON.stringify(key) + ":" + canonical(record[key])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

// Match the current backend normalization for verification only.
// The server remains responsible for sanitization and validation.
function stripMarkup(value: string): string {
  return value.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "").replace(/<[^>]+>/g, "");
}

function expectedBlock(block: DraftBlock): unknown {
  switch (block.type) {
    case "text": return { type: block.type, payload: { body: block.payload.body } };
    case "callout": return { type: block.type, payload: block.payload };
    case "math": return { type: block.type, payload: block.payload };
    case "diagram": return { type: block.type, payload: block.payload };
    case "image": return { type: block.type, payload: { assetId: block.payload.assetId, altText: block.payload.altText.trim(), ...(block.payload.caption !== undefined ? { caption: block.payload.caption.trim() } : {}) } };
    case "activity": return { type: block.type, payload: { ...(block.payload.activityId ? { activityId: block.payload.activityId } : {}), title: block.payload.title.trim(), instructions: block.payload.instructions.trim(), ...(block.payload.expectedOutcome !== undefined ? { expectedOutcome: block.payload.expectedOutcome.trim() } : {}), ...(block.payload.estimatedMinutes !== undefined ? { estimatedMinutes: block.payload.estimatedMinutes } : {}) } };
    case "code": return { type: block.type, payload: { language: block.payload.language?.trim() || undefined, body: block.payload.body } };
    case "link": return { type: block.type, payload: { url: block.payload.url.trim(), label: stripMarkup(block.payload.label).trim() } };
    case "assessment": return { type: block.type, payload: { assessmentId: block.payload.assessmentId, label: block.payload.label?.trim() } };
    case "checklist": return { type: block.type, payload: { items: block.payload.items.map((item) => ({ id: item.id.trim(), label: stripMarkup(item.label).trim() })) } };
    case "problem": {
      const url = new URL(block.payload.url.trim());
      url.hash = "";
      const label = block.payload.label?.trim();
      return { type: block.type, payload: { url: url.href, normalizedUrl: url.href, ...(label ? { label } : {}) } };
    }
  }
}

export function verifiesSavedContent(submitted: readonly DraftBlock[], persisted: readonly ContentBlock[]): boolean {
  try {
    const actual = persisted.slice().sort((a, b) => a.position - b.position).map(({ type, payload }) => ({ type, payload }));
    return canonical(actual) === canonical(submitted.map(expectedBlock));
  } catch {
    return false;
  }
}
