import type { ApiClient } from "../client";
import type { operations } from "../generated/backend";

type Ops = operations;
export type SavedGuideProgress = Ops["StudyGuideSavesController_status"]["responses"][200]["content"]["application/json"];
export type SavedGuidePage = Ops["StudyGuideSavesController_list"]["responses"][200]["content"]["application/json"];
type ProgressInput = Ops["StudyGuideSavesController_progress"]["requestBody"]["content"]["application/json"];

const base = "/learning/saved-guides";
const guidePath = (id: string) => `${base}/${encodeURIComponent(id)}`;

export function createStudyGuideSavesApi(client: ApiClient) {
  return {
    async list(after: string | undefined, signal: AbortSignal) {
      return await client.request({ path: base, query: { after }, recoverAuth: true, signal }) as SavedGuidePage;
    },
    async status(id: string, signal: AbortSignal) {
      return await client.request({ path: guidePath(id), recoverAuth: true, signal }) as SavedGuideProgress;
    },
    async save(id: string, signal: AbortSignal) {
      return await client.request({ path: guidePath(id), method: "PUT", recoverAuth: true, signal }) as SavedGuideProgress;
    },
    async progress(id: string, body: ProgressInput, signal: AbortSignal) {
      return await client.request({ path: guidePath(id), method: "PATCH", body, recoverAuth: true, signal }) as SavedGuideProgress;
    },
    async remove(id: string, signal: AbortSignal) {
      await client.request({ path: guidePath(id), method: "DELETE", response: "empty", recoverAuth: true, signal });
    },
  };
}
