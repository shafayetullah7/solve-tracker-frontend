import { describe, expect, it } from "vitest";
import {
  imageBlockFromUpload, validateStudyImageAlt, validateStudyImageFile,
  STUDY_IMAGE_MAX_BYTES,
} from "./learning-image-upload";

const guideId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const mediaId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const receipt = {
  id: mediaId,
  url: "https://res.cloudinary.com/demo/image/upload/users/test.webp",
};

describe("shared-media study image authoring", () => {
  it("rejects unsupported, empty, or oversized images before uploading", () => {
    expect(validateStudyImageFile({ type: "image/png", size: 100 })).toBeUndefined();
    expect(validateStudyImageFile({ type: "image/jpeg", size: 100 })).toBeUndefined();
    expect(validateStudyImageFile({ type: "image/webp", size: STUDY_IMAGE_MAX_BYTES })).toBeUndefined();
    expect(validateStudyImageFile({ type: "image/svg+xml", size: 100 })).toMatch(/PNG/);
    expect(validateStudyImageFile({ type: "image/png", size: 0 })).toMatch(/5 MiB/);
    expect(validateStudyImageFile({ type: "image/png", size: STUDY_IMAGE_MAX_BYTES + 1 })).toMatch(/5 MiB/);
  });

  it("requires meaningful alternative text", () => {
    expect(validateStudyImageAlt(" Board pinout ")).toBeUndefined();
    expect(validateStudyImageAlt("   ")).toMatch(/Describe/);
    expect(validateStudyImageAlt("a".repeat(501))).toMatch(/Describe/);
  });

  it("stores mediaId, not Cloudinary URLs, in authored content", () => {
    expect(imageBlockFromUpload(receipt, guideId, " Circuit diagram ", " Board ")).toEqual({
      type: "image",
      payload: { mediaId, altText: "Circuit diagram", caption: "Board" },
    });
  });

  it("rejects malformed media receipts, provider URLs, or guide identifiers", () => {
    for (const invalid of [
      { ...receipt, id: "../file" },
      { ...receipt, id: "https://example.com/image.jpg" },
      { ...receipt, url: "javascript:alert(1)" },
      { ...receipt, url: "https://evil.example/picture.png" },
      { ...receipt, url: "not-a-url" },
    ]) expect(() => imageBlockFromUpload(invalid, guideId, "Board")).toThrow(/invalid upload receipt/);
    expect(() => imageBlockFromUpload(receipt, "../invalid", "Board")).toThrow(/invalid upload receipt/);
    expect(() => imageBlockFromUpload(receipt, guideId, "  ")).toThrow(/invalid upload receipt/);
  });
});
