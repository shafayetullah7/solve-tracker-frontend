import { createEffect, Show } from "solid-js";
import { useLocation } from "@solidjs/router";
import { IconPlus } from "../../icons";
import {
  learningImportPath,
  learningNewGuidePath,
} from "../../lib/learning/paths";
import { problemNewPath } from "../../lib/problems/paths";
import { paths } from "../../router";

const TOPIC_CREATE_HASH = "#topic-create-name";

export type CreateMenuProps = {
  learningEnabled: boolean;
  onNavigate?: () => void;
};

export function CreateMenu(props: CreateMenuProps) {
  const location = useLocation();
  let disclosure: HTMLDetailsElement | undefined;
  const closeOnNavigate = () => {
    if (disclosure) disclosure.open = false;
    props.onNavigate?.();
  };
  createEffect(() => location.pathname, () => { if (disclosure) disclosure.open = false; });

  return (
    <details ref={disclosure} class="workspace-create group" onKeyDown={(event) => {
      if (event.key === "Escape" && disclosure?.open) {
        event.stopPropagation();
        event.preventDefault();
        disclosure.open = false;
        disclosure.querySelector("summary")?.focus();
      }
    }}>
      <summary
        class="ui-button flex w-full cursor-pointer list-none items-center justify-center gap-2 [&::-webkit-details-marker]:hidden"
        data-variant="primary"
      >
        <IconPlus class="h-5 w-5 shrink-0" />
        Create
      </summary>
      <div
        class="workspace-create-links mt-2 rounded-control border border-line bg-surface p-1"
        aria-label="Create actions"
      >
        <Show when={props.learningEnabled}>
          <a
            class="flex min-h-11 items-center rounded-control px-3 text-sm text-ink hover:bg-surface-muted"
            href={learningNewGuidePath()}
            onClick={closeOnNavigate}
          >
            New guide
          </a>
          <a
            class="flex min-h-11 items-center rounded-control px-3 text-sm text-ink hover:bg-surface-muted"
            href={learningImportPath()}
            onClick={closeOnNavigate}
          >
            Import guide
          </a>
        </Show>
        <a
          class="flex min-h-11 items-center rounded-control px-3 text-sm text-ink hover:bg-surface-muted"
          href={problemNewPath()}
          onClick={closeOnNavigate}
        >
          Add problem
        </a>
        <a
          class="flex min-h-11 items-center rounded-control px-3 text-sm text-ink hover:bg-surface-muted"
          href={`${paths.app.topics()}${TOPIC_CREATE_HASH}`}
          onClick={closeOnNavigate}
        >
          New topic
        </a>
      </div>
    </details>
  );
}