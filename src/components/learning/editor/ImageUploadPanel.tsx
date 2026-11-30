import { createEffect, createSignal, onCleanup, Show } from "solid-js";
import { Button } from "../../ui/Button";
import { FormAlert } from "../../ui/FormAlert";
import {
  imageBlockFromUpload, validateStudyImageAlt, validateStudyImageFile,
  type LearningImageUploadReceipt,
} from "../../../lib/learning/learning-image-upload";

export type ImageUploadPanelProps = {
  guideId: string;
  disabled?: boolean;
  onUpload: (
    file: File, altText: string, signal: AbortSignal, requestId: string,
  ) => Promise<LearningImageUploadReceipt>;
  onInserted: (block: ReturnType<typeof imageBlockFromUpload>) => void;
  onCancel: () => void;
};

/** This component never enables uploads by itself. The editor must inject an
 * explicit, readiness-gated transport. A successful upload is not a saved
 * lesson block until the editor's normal save flow succeeds.
 */
export function ImageUploadPanel(props: ImageUploadPanelProps) {
  const [file, setFile] = createSignal<File>();
  const [altText, setAltText] = createSignal("");
  const [caption, setCaption] = createSignal("");
  const [preview, setPreview] = createSignal<string>();
  const [error, setError] = createSignal("");
  const [uploading, setUploading] = createSignal(false);
  const [uploaded, setUploaded] = createSignal(false);
  let controller: AbortController | undefined;
  let retryRequestId: string | undefined;

  createEffect(() => {
    const selected = file();
    if (!selected || validateStudyImageFile(selected)) { setPreview(undefined); return; }
    const url = URL.createObjectURL(selected);
    setPreview(url);
    onCleanup(() => URL.revokeObjectURL(url));
  });
  onCleanup(() => controller?.abort());

  function cancelUpload() {
    if (!uploading()) return;
    controller?.abort();
    setUploading(false);
    setError("Upload canceled. The server may still be processing; check for unused images before retrying.");
  }

  const validation = () => {
    const selected = file();
    if (!selected) return "Choose an image.";
    return validateStudyImageFile(selected) ?? validateStudyImageAlt(altText());
  };

  function selectedFile(value?: File) {
    if (uploading() || uploaded()) return;
    setFile(value);
    retryRequestId = undefined;
    setError("");
  }

  async function upload() {
    if (props.disabled || uploading() || uploaded() || validation()) return;
    const selected = file();
    if (!selected) return;
    const attempt = new AbortController();
    controller = attempt;
    retryRequestId ??= crypto.randomUUID();
    setUploading(true);
    setError("");
    try {
      const receipt = await props.onUpload(selected, altText().trim(), attempt.signal, retryRequestId);
      if (attempt.signal.aborted || controller !== attempt) return;
      const block = imageBlockFromUpload(receipt, props.guideId, caption());
      setUploaded(true);
      props.onInserted(block);
    } catch (cause) {
      if (!attempt.signal.aborted && controller === attempt) {
        setError(cause instanceof Error ? cause.message : "Image upload failed. Try again.");
      }
    } finally {
      if (controller === attempt) {
        controller = undefined;
        setUploading(false);
      }
    }
  }

  return (
    <section class="space-y-3 rounded-panel border border-line p-4" aria-label="Insert private image">
      <p class="text-sm font-semibold">Add a private image</p>
      <label class="block space-y-1 text-sm">
        <span class="text-muted">Select image (PNG, JPEG or WebP, up to 5 MiB)</span>
        <input class="ui-field w-full" type="file" aria-label="Image file"
          accept="image/png,image/jpeg,image/webp"
          disabled={props.disabled || uploading() || uploaded()}
          onChange={(event) => selectedFile(event.currentTarget.files?.[0])} />
      </label>
      <Show when={preview()}>
        {(url) => <img class="max-h-64 max-w-full rounded-control object-contain"
          src={url()} alt="Selected image preview" />}
      </Show>
      <label class="block space-y-1 text-sm">
        <span class="text-muted">Alternative text (required)</span>
        <input class="ui-field w-full" aria-label="New image alternative text" maxlength={500}
          disabled={props.disabled || uploading() || uploaded()}
          value={altText()} onInput={(event) => {
            retryRequestId = undefined;
            setAltText(event.currentTarget.value);
          }} />
      </label>
      <label class="block space-y-1 text-sm">
        <span class="text-muted">Caption (optional)</span>
        <input class="ui-field w-full" aria-label="New image caption" maxlength={500}
          disabled={props.disabled || uploading() || uploaded()}
          value={caption()} onInput={(event) => setCaption(event.currentTarget.value)} />
      </label>
      <Show when={error()}>
        {(message) => <FormAlert variant="error">{message()}</FormAlert>}
      </Show>
      <p class="text-xs text-muted" role="status">
        {uploading() ? "Uploading and processing image…" :
          uploaded() ? "Image added to the draft. Save the lesson to keep the reference." :
          file() ? validation() ?? "Ready to upload." : "Select an image to begin."}
      </p>
      <div class="flex flex-wrap gap-2">
        <Button type="button" disabled={props.disabled || uploading() || uploaded() || Boolean(validation())}
          onClick={() => void upload()}>{uploading() ? "Uploading…" : "Upload and insert"}</Button>
        <Show when={uploading()} fallback={
          <Button type="button" variant="secondary" onClick={props.onCancel}>Cancel</Button>
        }>
          <Button type="button" variant="secondary" onClick={cancelUpload}>Cancel upload</Button>
        </Show>
      </div>
    </section>
  );
}
