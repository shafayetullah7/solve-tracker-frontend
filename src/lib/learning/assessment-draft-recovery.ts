import type { QuestionInput } from "../api/modules/learning-assessment-author.api";

const PREFIX = "practice.assessment.draft.v1";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;
const MAX_BYTES = 512_000;

export type RecoveredAssessmentDraft = {
  fingerprint: string;
  questions: QuestionInput[];
  savedAt: number;
};

export function assessmentRecoveryKey(ownerId: string, guideId: string, assessmentId: string): string {
  return [PREFIX, ownerId, guideId, assessmentId].join(":");
}

function storage(): Storage | undefined {
  try { return typeof window !== "undefined" ? window.sessionStorage : undefined; }
  catch { return undefined; }
}

export function removeAssessmentRecovery(key: string): void {
  try { storage()?.removeItem(key); } catch { /* Private mode / storage policies */ }
}

export function saveAssessmentRecovery(
  key: string,
  fingerprint: string,
  questions: readonly QuestionInput[],
): boolean {
  const value = JSON.stringify({ fingerprint, questions, savedAt: Date.now() });
  if (value.length > MAX_BYTES) return false;
  try {
    const target = storage();
    if (!target) return false;
    target.setItem(key, value);
    return true;
  } catch { return false; }
}

export function readAssessmentRecovery(key: string): RecoveredAssessmentDraft | undefined {
  let raw: string | null = null;
  try { raw = storage()?.getItem(key) ?? null; } catch { return undefined; }
  if (!raw) return undefined;
  try {
    if (raw.length > MAX_BYTES) throw new Error("oversize");
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) throw new Error("invalid");
    const value = parsed as Record<string, unknown>;
    if (
      typeof value.fingerprint !== "string" ||
      !/^[a-f0-9]{64}$/.test(value.fingerprint) ||
      typeof value.savedAt !== "number" ||
      !Number.isFinite(value.savedAt) ||
      value.savedAt > Date.now() ||
      Date.now() - value.savedAt > MAX_AGE_MS ||
      !Array.isArray(value.questions) ||
      value.questions.length > 100
    ) throw new Error("invalid");
    // Recovered data is never sent to the server directly. The editor must
    // validate it and require an explicit user restore first.
    return value as RecoveredAssessmentDraft;
  } catch {
    removeAssessmentRecovery(key);
    return undefined;
  }
}
