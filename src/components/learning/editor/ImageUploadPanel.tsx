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
  onUpload: (file: File, signal?: AbortSignal) => Promise<LearningImageUploadReceipt>;
  onInserted: (block: ReturnType<typeof imageBlockFromUpload>, previewUrl: string) => boolean;
  onCancel: () => void;
};

/** Uses the existing shared media uploader provided by the editor.
 * An uploaded Cloudinary file is not an authored lesson block until the
 * editor's normal content-save operation successfully links its mediaId.
 */
export function ImageUploadPanel(props: ImageUploadPanelProps) {
  const [file, setFile] = createSignal<File>();
  const [altText, setAltText] = createSignal("");
  const [caption, setCaption] = createSignal("");
  const [preview, setPreview] = createSignal<string>();
  const [error, setError] = createSignal("");
  const [uploading, setUploading] = createSignal(false);
  const [uploaded, setUploaded] = createSignal(false);
  const [pendingInsertion, setPendingInsertion] = createSignal<{ block: ReturnType<typeof imageBlockFromUpload>; url: string }>();
  let controller: AbortController | undefined;

  // Keep a single object URL alive for the currently selected file.
  // Dispose synchronously when the file changes and when the panel unmounts.
  let currentPreviewUrl: string | undefined;
  createEffect(file, (selected) => {
    if (currentPreviewUrl) {
      URL.revokeObjectURL(currentPreviewUrl);
      currentPreviewUrl = undefined;
    }
    if (!selected || validateStudyImageFile(selected)) {
      setPreview(undefined);
      return;
    }
    const url = URL.createObjectURL(selected);
    currentPreviewUrl = url;
    setPreview(url);
  });
  onCleanup(() => {
    if (currentPreviewUrl) URL.revokeObjectURL(currentPreviewUrl);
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
    if (uploading() || uploaded() || pendingInsertion()) return;
    setFile(value);
    setError("");
  }

  function insertUploaded(block: ReturnType<typeof imageBlockFromUpload>, url: string): boolean {
    if (!props.onInserted(block, url)) {
      setError("Image uploaded, but the lesson draft could not accept it. Retry insertion when the editor is ready; the image will not be uploaded again.");
      return false;
    }
    setPendingInsertion(undefined);
    setUploaded(true);
    setError("");
    return true;
  }

  function retryInsertion() {
    const pending = pendingInsertion();
    if (!pending || props.disabled || uploading() || uploaded()) return;
    insertUploaded(pending.block, pending.url);
  }

  async function upload() {
    if (props.disabled || uploading() || uploaded() || pendingInsertion() || validation()) return;
    const selected = file();
    if (!selected) return;
    const attempt = new AbortController();
    controller = attempt;
    setUploading(true);
    setError("");
    try {
      const receipt = await props.onUpload(selected, attempt.signal);
      if (attempt.signal.aborted || controller !== attempt) return;
      const block = imageBlockFromUpload(receipt, props.guideId, altText(), caption());
      setPendingInsertion({ block, url: receipt.url });
      insertUploaded(block, receipt.url);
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
    <section class="space-y-3 rounded-panel border border-line p-4" aria-label="Insert image">
      <p class="text-sm font-semibold">Add image</p>
      <label class="block space-y-1 text-sm">
        <span class="text-muted">Select image (PNG, JPEG or WebP, up to 5 MiB)</span>
        <input class="ui-field w-full" type="file" aria-label="Image file"
          accept="image/png,image/jpeg,image/webp"
          disabled={props.disabled || uploading() || uploaded() || Boolean(pendingInsertion())}
          onChange={(event) => selectedFile(event.currentTarget.files?.[0])} />
      </label>
      <Show when={preview()}>
        {(url) => <img class="max-h-64 max-w-full rounded-control object-contain"
          src={url()} alt="Selected image preview" />}
      </Show>
      <label class="block space-y-1 text-sm">
        <span class="text-muted">Alternative text (required)</span>
        <input class="ui-field w-full" aria-label="New image alternative text" maxlength={500}
          disabled={props.disabled || uploading() || uploaded() || Boolean(pendingInsertion())}
          value={altText()} onInput={(event) => {
            setAltText(event.currentTarget.value);
          }} />
      </label>
      <label class="block space-y-1 text-sm">
        <span class="text-muted">Caption (optional)</span>
        <input class="ui-field w-full" aria-label="New image caption" maxlength={500}
          disabled={props.disabled || uploading() || uploaded() || Boolean(pendingInsertion())}
          value={caption()} onInput={(event) => setCaption(event.currentTarget.value)} />
      </label>
      <Show when={error()}>
        {(message) => <FormAlert variant="error">{message()}</FormAlert>}
      </Show>
      <p class="text-xs text-muted" role="status">
        {uploading() ? "Uploading image…" :
          uploaded() ? "Image added to the draft. Save the lesson to keep the reference." :
          pendingInsertion() ? "Upload completed. The lesson has not accepted the image yet." :
          file() ? validation() ?? "Ready to upload." : "Select an image to begin."}
      </p>
      <div class="flex flex-wrap gap-2">
        <Show when={pendingInsertion()} fallback={
          <Button type="button" disabled={props.disabled || uploading() || uploaded() || Boolean(validation())}
            onClick={() => void upload()}>{uploading() ? "Uploading…" : "Upload and insert"}</Button>
        }>
          <Button type="button" disabled={props.disabled || uploading() || uploaded()}
            onClick={retryInsertion}>Retry insertion</Button>
        </Show>
        <Show when={uploading()} fallback={
          <Button type="button" variant="secondary" onClick={props.onCancel}>Cancel</Button>
        }>
          <Button type="button" variant="secondary" onClick={cancelUpload}>Cancel upload</Button>
        </Show>
      </div>
    </section>
  );
}
