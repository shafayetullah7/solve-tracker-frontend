import { createSignal, Show } from "solid-js";
import { ApiError } from "../../lib/api/errors";
import type { CopyTopicResponse } from "../../lib/api/modules/people.api";
import { discoverCopy } from "../../lib/discover/copy";
import { problemsBrowseHref } from "../../lib/problems/paths";
import { Button } from "../ui/Button";

export type PeopleCopyTopicButtonProps = {
  copyTopic: () => Promise<CopyTopicResponse | "unavailable">;
  onCopied?: (viewerTopicId: string) => void;
};

export function PeopleCopyTopicButton(props: PeopleCopyTopicButtonProps) {
  const [pending, setPending] = createSignal(false);
  const [message, setMessage] = createSignal<string | undefined>();
  const [viewerTopicId, setViewerTopicId] = createSignal<string | undefined>();

  async function copy() {
    if (pending()) return;
    setPending(true);
    setMessage(undefined);
    try {
      const result = await props.copyTopic();
      if (result === "unavailable") {
        setMessage("This topic is not available.");
        return;
      }
      setViewerTopicId(result.topicId);
      props.onCopied?.(result.topicId);
      setMessage(
        discoverCopy("toast.copyTopicSuccess", {
          added: result.added,
          linked: result.linked,
          topicName: result.topicName,
        }),
      );
    } catch (error) {
      setMessage(error instanceof ApiError && error.status === 409 ? "This list changed. Refresh the page before copying." : "Could not copy this topic.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div class="flex flex-wrap items-center gap-2">
      <Button type="button" variant="secondary" disabled={pending()} onClick={() => void copy()}>
        {pending() ? "…" : discoverCopy("list.copyTopic")}
      </Button>
      <Show when={viewerTopicId()}>
        {(id) => (
          <a
            class="text-label text-brand hover:underline"
            href={problemsBrowseHref({ topicId: id() })}
          >
            {discoverCopy("toast.copyTopicOpen")}
          </a>
        )}
      </Show>
      <Show when={message()}>
        <p class="text-sm text-muted" role="status">
          {message()}
        </p>
      </Show>
    </div>
  );
}