import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { apiUrl } from "../../../lib/api/api-origin";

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

function httpsDeliveryUrl(value: unknown): string | undefined {
  if (!value || typeof value !== "object" || !("url" in value)) return;
  const raw = (value as { url: unknown }).url;
  if (typeof raw !== "string") return;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return;
    return url.href;
  } catch {
    return;
  }
}

/** Credentialed API URL for an owned guide image. The response is JSON `{ url }`
 * pointing at the public Cloudinary asset. Never build a URL from user-authored
 * URLs, raw paths, or storage keys.
 */
export function learningImageUrl(guideId: string, mediaId: string): string | undefined {
  if (!UUID.test(guideId) || !UUID.test(mediaId)) return;
  return apiUrl(`/learning/guides/${guideId}/images/${mediaId}`);
}

export function LearningImageBlock(props: { guideId?: string; payload: LearningImagePayload; previewUrl?: string }) {
  const [resolved, setResolved] = createSignal<string | undefined>();
  let controller: AbortController | undefined;
  onCleanup(() => controller?.abort());
  createEffect(
    () => ({
      preview: props.previewUrl,
      guideId: props.guideId,
      mediaId: props.payload.mediaId,
    }),
    (current) => {
      controller?.abort();
      controller = undefined;
      if (current.preview) {
        setResolved(current.preview);
        return;
      }
      const requestUrl = current.guideId
        ? learningImageUrl(current.guideId, current.mediaId)
        : undefined;
      if (!requestUrl) {
        setResolved(undefined);
        return;
      }
      const next = new AbortController();
      controller = next;
      void fetch(requestUrl, {
        credentials: "include",
        headers: { Accept: "application/json" },
        signal: next.signal,
      }).then(async (response) => {
        if (!response.ok || next.signal.aborted) return;
        const delivery = httpsDeliveryUrl(await response.json());
        if (delivery && !next.signal.aborted) setResolved(delivery);
      }).catch(() => {
        /* Leave the preview fallback when the API is unreachable. */
      });
    },
  );
  return (
    <figure class="study-resource min-w-0 space-y-2">
      <Show when={resolved()} fallback={<p class="text-sm text-muted">Image preview is available in the saved study view.</p>}>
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
