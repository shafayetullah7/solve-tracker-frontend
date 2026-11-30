import { describe, expect, it } from "vitest";
import {
  imageBlockFromUpload, validateStudyImageAlt, validateStudyImageFile,
  STUDY_IMAGE_MAX_BYTES,
} from "./learning-image-upload";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const assetId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const receipt = {
  assetId, guideId, mimeType: "image/webp",
  byteSize: 123, width: 640, height: 480, altText: "Annotated circuit diagram",
};

describe("study image authoring safety", () => {
  it("rejects oversized, empty and unsupported file types before upload", () => {
    expect(validateStudyImageFile({ type: "image/png", size: 100 })).toBeUndefined();
    expect(validateStudyImageFile({ type: "image/jpeg", size: 100 })).toBeUndefined();
    expect(validateStudyImageFile({ type: "image/webp", size: STUDY_IMAGE_MAX_BYTES })).toBeUndefined();
    expect(validateStudyImageFile({ type: "image/svg+xml", size: 100 })).toMatch(/PNG/);
    expect(validateStudyImageFile({ type: "image/png", size: 0 })).toMatch(/5 MiB/);
    expect(validateStudyImageFile({ type: "image/png", size: STUDY_IMAGE_MAX_BYTES + 1 })).toMatch(/5 MiB/);
  });

  it("requires meaningful alt text", () => {
    expect(validateStudyImageAlt(" Board pinout ")).toBeUndefined();
    expect(validateStudyImageAlt("   ")).toMatch(/Describe/);
    expect(validateStudyImageAlt("a".repeat(501))).toMatch(/Describe/);
  });

  it("converts only a guide-matching private receipt to an image block", () => {
    expect(imageBlockFromUpload(receipt, guideId, " Board ")).toEqual({
      type: "image",
      payload: { assetId, altText: receipt.altText, caption: "Board" },
    });
  });

  it("rejects unrelated guide assets and forged or malformed server metadata", () => {
    for (const invalid of [
      { ...receipt, guideId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" },
      { ...receipt, assetId: "../file" },
      { ...receipt, mimeType: "image/svg+xml" },
      { ...receipt, byteSize: STUDY_IMAGE_MAX_BYTES + 1 },
      { ...receipt, width: 0 },
      { ...receipt, height: 10000 },
      { ...receipt, width: 8192, height: 8192 },
      { ...receipt, altText: "" },
    ]) expect(() => imageBlockFromUpload(invalid, guideId)).toThrow(/invalid upload receipt/);
  });
});
