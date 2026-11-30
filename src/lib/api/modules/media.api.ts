import { uploadMultipart } from "../multipart";
import { ApiError } from "../errors";
import { createApiClient, type ApiClient } from "../client";
import type { operations } from "../generated/backend";

export type MediaUploadResponse =
  operations["MediaController_upload"]["responses"][201]["content"]["application/json"];

function decodeUpload(value: unknown): MediaUploadResponse {
  if (
    typeof value !== "object" ||
    value === null ||
    typeof (value as { id?: unknown }).id !== "string" ||
    typeof (value as { url?: unknown }).url !== "string"
  ) {
    throw new ApiError("contract", "Invalid media upload response.");
  }
  return { id: (value as { id: string }).id, url: (value as { url: string }).url };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The same upload pipeline is used by avatars and study-guide images. */
export function createMediaApi(options?: { fetch?: typeof fetch; timeoutMs?: number; client?: ApiClient }) {
  const client = options?.client ?? createApiClient(options);
  async function uploadImage(file: File, signal?: AbortSignal): Promise<MediaUploadResponse> {
    if (options?.client) {
      const formData = new FormData();
      formData.append("file", file);
      return decodeUpload(await client.request({
        path: "/media",
        method: "POST",
        formData,
        signal,
        recoverAuth: true,
      }));
    }
    return decodeUpload(
      await uploadMultipart({
        path: "/media",
        file,
        signal,
        fetch: options?.fetch,
        timeoutMs: options?.timeoutMs,
      }),
    );
  }
  return {
    uploadImage,
    uploadAvatar: uploadImage,
    async resolveOwnedImage(mediaId: string, signal?: AbortSignal): Promise<MediaUploadResponse> {
      if (!UUID.test(mediaId))
        throw new ApiError("contract", "Invalid media id.");
      return decodeUpload(await client.request({
        path: `/media/${mediaId}`,
        signal,
        recoverAuth: true,
      }));
    },
  };
}