import { describe, expect, it } from "vitest";
import { safeLearningExternalHref } from "./safe-external-url";

describe("safeLearningExternalHref", () => {
  it("accepts regular HTTP(S) navigation links", () => {
    expect(safeLearningExternalHref("https://docs.rust-lang.org/book/#ownership"))
      .toBe("https://docs.rust-lang.org/book/#ownership");
    expect(safeLearningExternalHref("http://example.com/reference"))
      .toBe("http://example.com/reference");
  });

  it("rejects executable and ambiguous untrusted URLs", () => {
    for (const url of [
      "javascript:alert(1)",
      "data:text/html,<svg onload=alert(1)>",
      "file:///etc/passwd",
      "https://user:pass@example.com",
      "https://example.com\\@attacker.test/",
      "https://example.com\n/path",
      "https://example.com\t/path",
      " https://example.com/",
      "https://example.com/ ",
      "https://",
      "//example.com/path",
      "https://example.com/".repeat(200),
      null,
      123,
    ]) {
      expect(safeLearningExternalHref(url)).toBeUndefined();
    }
  });
});
