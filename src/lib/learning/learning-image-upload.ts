import { isLearningImagePayload, type LearningImagePayload } from "../../components/learning/blocks/LearningImageBlock";

export const STUDY_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const STUDY_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

// Standard POST /media receipt, shared with avatars and gallery uploads.
export type LearningImageUploadReceipt = {
  id: string;
  url: string;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function validateStudyImageFile(file: Pick<File, "size" | "type">): string | undefined {
  if (!STUDY_IMAGE_TYPES.some(type => type === file.type))
    return "Choose a PNG, JPEG, or WebP image.";
  if (file.size <= 0 || file.size > STUDY_IMAGE_MAX_BYTES)
    return "Images must be larger than zero and no more than 5 MiB.";
}

export function validateStudyImageAlt(value: string): string | undefined {
  if (!value.trim() || value.trim().length > 500)
    return "Describe the image in 1–500 characters.";
}

/** The Cloudinary URL is only used for display. Authored content persists
 * mediaId + alternative text, never provider URLs or storage paths.
 */
export function imageBlockFromUpload(
  receipt: unknown, guideId: string, altText: string, caption = "",
): { type: "image"; payload: LearningImagePayload } {
  if (!receipt || typeof receipt !== "object" || Array.isArray(receipt))
    throw new Error("Image service returned an invalid upload receipt.");
  const value = receipt as Record<string, unknown>;
  const payload = {
    mediaId: value.id, altText: altText.trim(),
    ...(caption.trim() ? { caption: caption.trim() } : {}),
  };
  if (!UUID.test(guideId) ||
    typeof value.id !== "string" ||
    typeof value.url !== "string" ||
    !isLearningImagePayload(payload))
    throw new Error("Image service returned an invalid upload receipt.");
  try {
    const url = new URL(value.url);
    if (url.protocol !== "https:" || url.hostname !== "res.cloudinary.com")
      throw new Error("Unexpected image provider URL.");
  } catch {
    throw new Error("Image service returned an invalid upload receipt.");
  }
  return { type: "image", payload: payload as LearningImagePayload };
}
