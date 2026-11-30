import { isLearningImagePayload, type LearningImagePayload } from "../../components/learning/blocks/LearningImageBlock";

export const STUDY_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const STUDY_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;

export type LearningImageUploadReceipt = {
  assetId: string;
  guideId: string;
  mimeType: "image/webp";
  byteSize: number;
  width: number;
  height: number;
  altText: string;
};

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

export function imageBlockFromUpload(
  receipt: unknown, guideId: string,
  caption = "",
): { type: "image"; payload: LearningImagePayload } {
  if (!receipt || typeof receipt !== "object" || Array.isArray(receipt))
    throw new Error("Image service returned an invalid upload receipt.");
  const value = receipt as Record<string, unknown>;
  if (value.guideId !== guideId || value.mimeType !== "image/webp" ||
    typeof value.byteSize !== "number" || !Number.isInteger(value.byteSize) ||
    value.byteSize < 1 || value.byteSize > STUDY_IMAGE_MAX_BYTES ||
    typeof value.width !== "number" || !Number.isInteger(value.width) ||
    value.width < 1 || value.width > 8192 ||
    typeof value.height !== "number" || !Number.isInteger(value.height) ||
    value.height < 1 || value.height > 8192 ||
    value.width * value.height > 16_777_216 ||
    !isLearningImagePayload({
      assetId: value.assetId, altText: value.altText,
      ...(caption.trim() ? { caption: caption.trim() } : {}),
    })) throw new Error("Image service returned an invalid upload receipt.");
  return { type: "image", payload: {
    assetId: value.assetId as string,
    altText: (value.altText as string).trim(),
    ...(caption.trim() ? { caption: caption.trim() } : {}),
  } };
}
