import type { ContentBlock } from "../api/modules/learning-guides.api";
import { isActivityPayload } from "../../components/learning/blocks/ActivityBlock";
import { isLearningImagePayload } from "../../components/learning/blocks/LearningImageBlock";
import { isDiagramPayload } from "../../components/learning/blocks/DiagramPreview";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

function onlyKeys(value: Record<string, unknown>, allowed: readonly string[]): boolean {
  return Object.keys(value).every((key) => allowed.includes(key));
}

/**
 * Never allow a read-modify-write editor to rewrite a block it cannot decode.
 * The server's current block types are supported; future/invalid payloads
 * must be preserved on the server until a compatible editor is available.
 */
export function unreadableContentBlocks(blocks: readonly ContentBlock[]): number[] {
  const indices: number[] = [];
  for (const [index, block] of blocks.entries()) {
    if (!isRecord(block) || block.schemaVersion !== 1) { indices.push(index); continue; }
    const payload = block.payload;
    if (!isRecord(payload)) { indices.push(index); continue; }
    let supported = false;
    switch (block.type) {
      case "text":
        supported = typeof payload.body === "string" && onlyKeys(payload, ["body"]);
        break;
      case "callout":
        supported = (payload.tone === "note" || payload.tone === "tip" || payload.tone === "warning") &&
          typeof payload.title === "string" && payload.title.length <= 160 &&
          typeof payload.body === "string" && payload.body.length <= 64000 &&
          onlyKeys(payload, ["tone", "title", "body"]);
        break;
      case "image":
        supported = isLearningImagePayload(payload);
        break;
      case "activity":
        supported = isActivityPayload(payload);
        break;
      case "diagram":
        supported = isDiagramPayload(payload);
        break;
      case "math":
        supported = (payload.mode === "inline" || payload.mode === "display") &&
          typeof payload.source === "string" && payload.source.length <= 8000 &&
          payload.source.trim().length > 0 &&
  // The control-character range is intentional: reject unsafe authored input.
  // eslint-disable-next-line no-control-regex
          !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(payload.source) &&
          (payload.caption === undefined ||
            (typeof payload.caption === "string" && payload.caption.length <= 240)) &&
          onlyKeys(payload, ["mode", "source", "caption"]);
        break;
      case "code":
        supported = typeof payload.body === "string" && optionalString(payload.language) &&
          onlyKeys(payload, ["body", "language"]);
        break;
      case "link":
        supported = typeof payload.url === "string" && typeof payload.label === "string" &&
          onlyKeys(payload, ["url", "label"]);
        break;
      case "problem":
        supported = typeof payload.url === "string" && optionalString(payload.label) &&
          onlyKeys(payload, ["url", "normalizedUrl", "label"]);
        break;
      case "assessment":
        supported = typeof payload.assessmentId === "string" && optionalString(payload.label) &&
          onlyKeys(payload, ["assessmentId", "label"]);
        break;
      case "checklist":
        supported = Array.isArray(payload.items) &&
          payload.items.every((item: unknown) =>
            isRecord(item) && typeof item.id === "string" && typeof item.label === "string" &&
            onlyKeys(item, ["id", "label"])) &&
          onlyKeys(payload, ["items"]);
        break;
      default:
        supported = false;
    }
    if (!supported) indices.push(index);
  }
  return indices;
}
