import type { ReplaceNodeContentInput } from "../api/modules/learning-guides.api";

type DraftBlock = ReplaceNodeContentInput["blocks"][number];
export type RecoveredContentDraft = {
  revision: string;
  blocks: DraftBlock[];
  savedAt: number;
};

const PREFIX = "practice.content.draft.v1";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_BYTES = 1_000_000;

export function contentRecoveryKey(ownerId: string, guideId: string, nodeId: string): string {
  return [PREFIX, ownerId, guideId, nodeId].join(":");
}

function storage(): Storage | undefined {
  try { return typeof window !== "undefined" ? window.sessionStorage : undefined; }
  catch { return undefined; }
}

export function discardContentRecovery(key: string): void {
  try { storage()?.removeItem(key); } catch { /* Storage may be unavailable. */ }
}

export function saveContentRecovery(
  key: string,
  revision: string,
  blocks: readonly DraftBlock[],
): boolean {
  const value = JSON.stringify({ revision, blocks, savedAt: Date.now() });
  if (value.length > MAX_BYTES || blocks.length > 200) return false;
  try {
    const target = storage();
    if (!target) return false;
    target.setItem(key, value);
    return true;
  } catch { return false; }
}

export function readContentRecovery(key: string): RecoveredContentDraft | undefined {
  let raw: string | null = null;
  try { raw = storage()?.getItem(key) ?? null; } catch { return undefined; }
  if (!raw) return undefined;
  try {
    if (raw.length > MAX_BYTES) throw new Error("oversize");
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      throw new Error("invalid");
    const value = parsed as Record<string, unknown>;
    if (typeof value.revision !== "string" || !/^[0-9]+$/.test(value.revision) ||
        typeof value.savedAt !== "number" || !Number.isFinite(value.savedAt) ||
        value.savedAt > Date.now() || Date.now() - value.savedAt > MAX_AGE_MS ||
        !Array.isArray(value.blocks) || value.blocks.length > 200 ||
        value.blocks.some(block => !block || typeof block !== "object" ||
          typeof block.type !== "string" || typeof block.payload !== "object" ||
          block.payload === null)) throw new Error("invalid");
    return value as RecoveredContentDraft;
  } catch {
    discardContentRecovery(key);
    return undefined;
  }
}
