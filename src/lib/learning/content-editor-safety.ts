import type { ContentBlock } from "../api/modules/learning-guides.api";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(value: unknown): boolean {
  return value === undefined || typeof value === "string";
}

/**
 * Never allow a read-modify-write editor to rewrite a block it cannot decode.
 * The server's six current block types are supported; future/invalid payloads
 * must be preserved on the server until a compatible editor is available.
 */
export function unreadableContentBlocks(blocks: readonly ContentBlock[]): number[] {
  const indices: number[] = [];
  for (const [index, block] of blocks.entries()) {
    const payload = block.payload;
    if (!isRecord(payload)) { indices.push(index); continue; }
    let supported = false;
    switch (block.type) {
      case "text":
        supported = typeof payload.body === "string";
        break;
      case "code":
        supported = typeof payload.body === "string" && optionalString(payload.language);
        break;
      case "link":
        supported = typeof payload.url === "string" && typeof payload.label === "string";
        break;
      case "problem":
        supported = typeof payload.url === "string" && optionalString(payload.label);
        break;
      case "assessment":
        supported = typeof payload.assessmentId === "string" && optionalString(payload.label);
        break;
      case "checklist":
        supported = Array.isArray(payload.items) &&
          payload.items.every((item: unknown) =>
            isRecord(item) && typeof item.id === "string" && typeof item.label === "string");
        break;
      default:
        supported = false;
    }
    if (!supported) indices.push(index);
  }
  return indices;
}
