import type { ApiClient } from "../client";
import { ApiError } from "../errors";
import type { operations } from "../generated/backend";
import type { MutationReceipt } from "./learning-guides.api";

export type ImportPreviewInput = {
  format: "json";
  content: string;
};
export type ImportPreviewResponse = {
  importId: string;
  guidePreview: {
    title: string;
    nodeCount: number;
    nodes: { localKey: string; parentLocalKey: string | null; title: string }[];
  };
  warnings: string[];
  expiresAt: string;
};
export type ImportCommitInput = { operationId: string };
export type StepExport =
  operations["LearningGuidesController_exportStep"]["responses"][200]["content"]["application/json"];
export type StepImportInput = {
  expectedContentRevision: string;
  operationId: string;
  /** A step export, a node from a guide export, or a bare block list. */
  document: unknown;
};
export type StepImportResult = MutationReceipt & {
  importedBlocks: number;
  skippedBlocks: { assessment: number; image: number };
};
export type GuideCopyInput = { operationId: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function count(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function decodeStepExport(value: unknown): StepExport {
  if (!isRecord(value) || value.schemaVersion !== 1 || typeof value.title !== "string" || !Array.isArray(value.blocks))
    throw new ApiError("contract", "Invalid step export.");
  return value as StepExport;
}

function decodeStepImport(value: unknown): StepImportResult {
  const receipt = decodeReceipt(value);
  const record = value as Record<string, unknown>;
  const skipped = record.skippedBlocks;
  if (!count(record.importedBlocks) || !isRecord(skipped) || !count(skipped.assessment) || !count(skipped.image))
    throw new ApiError("contract", "Invalid step import response.");
  return {
    ...receipt,
    importedBlocks: record.importedBlocks,
    skippedBlocks: { assessment: skipped.assessment, image: skipped.image },
  };
}

function decodeReceipt(value: unknown): MutationReceipt {
  if (
    !isRecord(value) ||
    typeof value.resourceId !== "string" ||
    typeof value.replayed !== "boolean"
  )
    throw new ApiError("contract", "Invalid mutation receipt.");
  return { resourceId: value.resourceId, replayed: value.replayed };
}

export function createLearningPortabilityApi(client: ApiClient) {
  return {
    async preview(input: ImportPreviewInput, signal?: AbortSignal): Promise<ImportPreviewResponse> {
      const value = await client.request({
        path: "/learning/imports/preview",
        method: "POST",
        body: input,
        signal,
        recoverAuth: true,
      });
      if (!isRecord(value) || typeof value.importId !== "string")
        throw new ApiError("contract", "Invalid import preview.");
      return value as ImportPreviewResponse;
    },
    async commit(importId: string, input: ImportCommitInput, signal?: AbortSignal): Promise<MutationReceipt> {
      return decodeReceipt(
        await client.request({
          path: `/learning/imports/${importId}/commit`,
          method: "POST",
          body: input,
          signal,
          recoverAuth: true,
        }),
      );
    },
    async exportGuide(
      guideId: string,
      format: "json" | "markdown",
      signal?: AbortSignal,
    ): Promise<unknown | string> {
      return client.request({
        path: `/learning/guides/${guideId}/export`,
        query: { format },
        response: format === "markdown" ? "text" : "json",
        signal,
        recoverAuth: true,
      });
    },
    async exportStep(guideId: string, nodeId: string, signal?: AbortSignal): Promise<StepExport> {
      return decodeStepExport(await client.request({
        path: `/learning/guides/${guideId}/nodes/${nodeId}/export`,
        signal,
        recoverAuth: true,
      }));
    },
    async importStep(guideId: string, nodeId: string, input: StepImportInput, signal?: AbortSignal): Promise<StepImportResult> {
      return decodeStepImport(await client.request({
        path: `/learning/guides/${guideId}/nodes/${nodeId}/content/import`,
        method: "PUT",
        body: input,
        signal,
        recoverAuth: true,
      }));
    },
    async copyGuide(guideId: string, input: GuideCopyInput, signal?: AbortSignal): Promise<MutationReceipt> {
      return decodeReceipt(
        await client.request({
          path: `/learning/guides/${guideId}/copies`,
          method: "POST",
          body: input,
          signal,
          recoverAuth: true,
        }),
      );
    },
  };
}