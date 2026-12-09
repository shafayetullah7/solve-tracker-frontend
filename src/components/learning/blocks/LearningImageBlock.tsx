import { apiUrl } from "../../../lib/api/api-origin";
import { Show } from "solid-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type LearningImagePayload = {
  mediaId: string;
  altText: string;
  caption?: string;
};

export function isLearningImagePayload(value: unknown): value is LearningImagePayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  return Object.keys(p).every((key) => ["mediaId", "altText", "caption"].includes(key)) &&
    typeof p.mediaId === "string" && UUID.test(p.mediaId) &&
    typeof p.altText === "string" && p.altText.trim().length > 0 && p.altText.length <= 500 &&
    (p.caption === undefined || (typeof p.caption === "string" && p.caption.length <= 500));
}

/** Browser requests the API directly; the backend validates ownership
 * before redirecting to the standard public Cloudinary asset.
 * Never build a URL from user-authored URLs, raw paths or storage keys.
 */
export function learningImageUrl(guideId: string, mediaId: string): string | undefined {
  if (!UUID.test(guideId) || !UUID.test(mediaId)) return;
  return apiUrl(`/learning/guides/${guideId}/images/${mediaId}`);
}

export function LearningImageBlock(props: { guideId?: string; payload: LearningImagePayload; previewUrl?: string }) {
  const src = () => props.previewUrl ?? (props.guideId
    ? learningImageUrl(props.guideId, props.payload.mediaId)
    : undefined);
  return (
    <figure class="study-resource min-w-0 space-y-2">
      <Show when={src()} fallback={<p class="text-sm text-muted">Image preview is available in the saved study view.</p>}>
        {(url) => <img src={url()} alt={props.payload.altText}
          loading="lazy" decoding="async" referrerpolicy="no-referrer"
          class="h-auto max-w-full rounded-control" />}
      </Show>
      <Show when={props.payload.caption?.trim()}>
        {(caption) => <figcaption class="text-sm text-muted">{caption()}</figcaption>}
      </Show>
    </figure>
  );
}
