import { IconGlobe, IconLock } from "../../icons";
import { createSignal, Show } from "solid-js";
import type { PatchTopicInput } from "../../lib/api/modules/topics.api";
import type { PracticeVisibility } from "../profile/ProfilePracticeVisibilityPanel";
import { discoverCopy } from "../../lib/discover/copy";
import { codePointLength } from "../../lib/forms/unicode";
import { Button } from "../ui/Button";
import { FormAlert } from "../ui/FormAlert";

export type TopicShareControlProps = {
  topicId: string;
  name: string;
  isPublic: boolean;
  description: string;
  ownerVisibility: PracticeVisibility;
  onPatch: (topicId: string, input: PatchTopicInput) => Promise<void>;
  onEnableTopicSharing?: () => Promise<void>;
};

export function TopicShareControl(props: TopicShareControlProps) {
  const [open, setOpen] = createSignal(false);
  const [isPublic, setIsPublic] = createSignal(false);
  const [description, setDescription] = createSignal("");
  const [pending, setPending] = createSignal(false);
  const [error, setError] = createSignal<string | undefined>();

  const sharingOff = () => props.ownerVisibility !== "topics";

  async function save() {
    setPending(true);
    setError(undefined);
    try {
      await props.onPatch(props.topicId, {
        isPublic: isPublic(),
        description: description(),
      });
      setOpen(false);
    } catch {
      setError("Could not save topic sharing.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      <Show
        when={!sharingOff()}
        fallback={
          <span class="inline-flex min-h-10 items-center gap-1.5 px-1 text-label text-muted" title={discoverCopy("topics.privateStatusHint")}>
            <IconLock class="size-4" /> {discoverCopy("topics.sharePrivate")}
          </span>
        }
      >
        <Button
          type="button"
          variant="secondary"
          aria-expanded={open()}
          aria-haspopup="dialog"
          disabled={pending()}
          onClick={() => {
            if (open()) {
              setOpen(false);
              return;
            }
            setIsPublic(props.isPublic);
            setDescription(props.description);
            setError(undefined);
            setOpen(true);
          }}
        >
          {props.isPublic ? <IconGlobe class="size-4" /> : <IconLock class="size-4" />}{" "}
          {props.isPublic ? discoverCopy("topics.sharePublic") : discoverCopy("topics.sharePrivate")}
        </Button>
        <Show when={open()}>
          <div
            role="dialog"
            class="absolute top-full left-0 z-20 mt-2 w-80 max-w-full rounded-panel border border-line bg-surface p-4 shadow-panel"
          >
            <p class="mb-3 text-sm text-muted">{discoverCopy("topics.shareMenuHint")}</p>
            <label class="mb-2 flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={isPublic()}
                onChange={(e) => setIsPublic(e.currentTarget.checked)}
                aria-label={
                  isPublic()
                    ? discoverCopy("topics.sharePublic")
                    : discoverCopy("topics.sharePrivate")
                }
              />
              {isPublic() ? discoverCopy("topics.sharePublic") : discoverCopy("topics.sharePrivate")}
            </label>
            <label class="block text-sm font-medium" for={`topic-desc-${props.topicId}`}>
              {discoverCopy("topics.descriptionLabel")}
            </label>
            <textarea
              id={`topic-desc-${props.topicId}`}
              class="mt-1 w-full rounded-control border border-line px-3 py-2 text-sm"
              rows={3}
              value={description()}
              onInput={(e) => setDescription(e.currentTarget.value)}
            />
            <p class="mt-1 text-xs text-muted">
              {discoverCopy("topics.descriptionCounter", {
                count: codePointLength(description()),
              })}
            </p>
            <div class="mt-3 flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={pending()} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={pending()}
                aria-busy={pending()}
                onClick={() => void save()}
              >
                Save
              </Button>
            </div>
            <Show when={error()}>
              <FormAlert class="mt-2" variant="error">
                {error()}
              </FormAlert>
            </Show>
          </div>
        </Show>
      </Show>
    </div>
  );
}