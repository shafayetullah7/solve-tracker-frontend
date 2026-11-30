import { Show } from "solid-js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type LearningImagePayload = {
  assetId: string;
  altText: string;
  caption?: string;
};

export function isLearningImagePayload(value: unknown): value is LearningImagePayload {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  return Object.keys(p).every((key) => ["assetId", "altText", "caption"].includes(key)) &&
    typeof p.assetId === "string" && UUID.test(p.assetId) &&
    typeof p.altText === "string" && p.altText.trim().length > 0 && p.altText.length <= 500 &&
    (p.caption === undefined || (typeof p.caption === "string" && p.caption.length <= 500));
}

/** Browser requests the private same-origin /api proxy, with session cookies.
 * Never build a URL from user-authored URLs, raw paths or storage keys.
 */
export function privateLearningImageUrl(guideId: string, assetId: string): string | undefined {
  if (!UUID.test(guideId) || !UUID.test(assetId)) return;
  return `/api/learning/guides/${guideId}/images/${assetId}`;
}

export function LearningImageBlock(props: { guideId?: string; payload: LearningImagePayload }) {
  const src = () => props.guideId
    ? privateLearningImageUrl(props.guideId, props.payload.assetId)
    : undefined;
  return (
    <figure class="study-resource min-w-0 space-y-2">
      <Show when={src()} fallback={<p class="text-sm text-muted">Private image preview is available in the saved study view.</p>}>
        {(url) => <img src={url()} alt={props.payload.altText}
          loading="lazy" decoding="async" referrerPolicy="no-referrer"
          class="h-auto max-w-full rounded-control" />}
      </Show>
      <Show when={props.payload.caption?.trim()}>
        {(caption) => <figcaption class="text-sm text-muted">{caption()}</figcaption>}
      </Show>
    </figure>
  );
}
