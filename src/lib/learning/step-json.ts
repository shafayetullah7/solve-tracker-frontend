import { ApiError } from "../api/errors";

/** Block types an author adds to a step by hand; step JSON leaves them out. */
export type ManualBlockCounts = { assessment: number; image: number };

export type StepJsonReading =
  | { ok: true; document: unknown; blockCount: number; skipped: ManualBlockCounts }
  | { ok: false; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Counts quiz and image blocks in any block list. */
export function manualBlockCounts(blocks: readonly unknown[]): ManualBlockCounts {
  const counts = { assessment: 0, image: 0 };
  for (const block of blocks) {
    const type = isRecord(block) ? block.type : undefined;
    if (type === "assessment" || type === "image") counts[type]++;
  }
  return counts;
}

/**
 * Reads pasted or uploaded step JSON far enough to preview an import. The
 * server validates every block; this only finds the block list.
 */
export function readStepJson(text: string): StepJsonReading {
  if (!text.trim()) return { ok: false, message: "Choose a file or paste step JSON." };
  let document: unknown;
  try {
    document = JSON.parse(text);
  } catch {
    return { ok: false, message: "This isn’t valid JSON. Check that you copied the whole file." };
  }
  const blocks = Array.isArray(document) ? document
    : isRecord(document) && Array.isArray(document.blocks) ? document.blocks : undefined;
  if (!blocks) {
    return {
      ok: false,
      message: isRecord(document) && Array.isArray(document.nodes)
        ? "This is a whole-guide export. Import it from your guide library, or copy one step from its \"nodes\" list."
        : "Expected step JSON: an object with a \"blocks\" list.",
    };
  }
  const skipped = manualBlockCounts(blocks);
  return { ok: true, document, blockCount: blocks.length - skipped.assessment - skipped.image, skipped };
}

/** "1 quiz block and 2 image blocks", or an empty string. */
export function describeManualBlocks(counts: ManualBlockCounts): string {
  const parts = [
    counts.assessment ? `${counts.assessment} quiz ${counts.assessment === 1 ? "block" : "blocks"}` : "",
    counts.image ? `${counts.image} image ${counts.image === 1 ? "block" : "blocks"}` : "",
  ].filter(Boolean);
  return parts.join(" and ");
}

/** The server's reason for refusing an import, with up to `limit` located problems. */
export function stepImportProblems(cause: unknown, limit = 6): { message: string; details: string[] } {
  if (!(cause instanceof ApiError)) return { message: "Could not import this JSON. Try again.", details: [] };
  if (cause.status === 409 && cause.code === "LEARNING_REVISION_CONFLICT")
    return { message: "This step changed while you were importing. Try the import again.", details: [] };
  const details = Array.isArray(cause.details)
    ? cause.details.flatMap((detail) => isRecord(detail) && Array.isArray(detail.path) && typeof detail.message === "string"
      ? [`${detail.path.join(".") || "document"}: ${detail.message}`] : [])
    : [];
  return {
    message: cause.message,
    details: details.length > limit ? [...details.slice(0, limit), `…and ${details.length - limit} more`] : details,
  };
}
