/**
 * Navigation-only URLs from authored/imported content.
 * Do not interpret executable schemes, credentials, backslash-repaired
 * authorities, or ASCII controls as trusted external anchors.
 *
 * This intentionally does not fetch or resolve the destination host.
 */
export function safeLearningExternalHref(value: unknown): string | undefined {
  if (typeof value !== "string" || value.length === 0 || value.length > 2048 ||
    value !== value.trim() || /[\\\u0000-\u0020\u007f]/.test(value) ||
    !/^https?:\/\//i.test(value)) return undefined;
  try {
    const url = new URL(value);
    if ((url.protocol !== "https:" && url.protocol !== "http:") ||
      !url.hostname || url.username || url.password) return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}
