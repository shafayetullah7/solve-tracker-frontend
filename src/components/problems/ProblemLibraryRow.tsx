import { IconExternalLink, IconMore } from "../../icons";
import { For, Show } from "solid-js";
import type { ProblemResponse } from "../../lib/api/modules/problems.api";
import {
  completionButtonLabel,
  completionButtonVariant,
} from "../../lib/problems/completion-actions";
import { problemDetailPath, problemEditPath } from "../../lib/problems/paths";
import { PlatformMark } from "../platforms/PlatformMark";
import { Badge } from "../ui/Badge";
import { Button } from "../ui/Button";

const TOPIC_CHIP_MAX = 4;

type ProblemLibraryRowProps = {
  problem: ProblemResponse;
  statusPending: boolean;
  actionsDisabled?: boolean;
  statusErrorMessage?: string;
  onToggleCompletion: () => void;
  onDelete: () => void;
};

export function ProblemLibraryRow(props: ProblemLibraryRowProps) {
  const visibleTopics = () => props.problem.topics.slice(0, TOPIC_CHIP_MAX);
  const overflowTopicCount = () =>
    Math.max(0, props.problem.topics.length - TOPIC_CHIP_MAX);

  return (
    <li class="problem-library-row group px-4 py-4 transition-colors duration-150 hover:bg-surface-muted/35 motion-reduce:transition-none sm:px-5">
      <div class="problem-row-layout">
        <div class="min-w-0 flex-1 space-y-2">
          <div class="flex flex-wrap items-center gap-2">
            <a
              class="min-w-0 max-w-full break-words [overflow-wrap:anywhere] text-base font-semibold leading-snug tracking-tight text-ink underline-offset-4 hover:text-brand hover:underline"
              href={problemDetailPath(props.problem.id)}
            >
              {props.problem.title}
            </a>
            <Badge
              tone={props.problem.status === "solved" ? "success" : "neutral"}
            >
              {props.problem.status === "solved" ? "Solved" : "Unsolved"}
            </Badge>
          </div>
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm leading-relaxed text-muted">
            <PlatformMark slug={props.problem.platformSlug} url={props.problem.url} />
            <Show when={props.problem.difficulty}>
              <span>{props.problem.difficulty}</span>
            </Show>
            <Show when={props.problem.rating != null}>
              <span class="tabular-nums">Rating {props.problem.rating}</span>
            </Show>
          </div>
          <Show
            when={props.problem.topics.length > 0}
            fallback={<p class="text-sm text-muted">No topics</p>}
          >
            <div class="flex flex-wrap gap-1.5">
              <For each={visibleTopics()}>
                {(topic) => <Badge tone="neutral">{topic.name}</Badge>}
              </For>
              <Show when={overflowTopicCount() > 0}>
                <Badge tone="neutral">+{overflowTopicCount()} more</Badge>
              </Show>
            </div>
          </Show>
          <Show when={props.statusErrorMessage}>
            <p class="text-sm text-danger" role="alert">
              {props.statusErrorMessage}
            </p>
          </Show>
        </div>

        <div class="problem-row-actions flex min-w-0 flex-wrap items-center gap-1 sm:gap-2">
          <a
            class="ui-button"
            data-variant="ghost"
            href={props.problem.url}
            aria-label={`Open ${props.problem.title} (opens in a new tab)`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open<IconExternalLink class="h-4 w-4 shrink-0" /><span class="sr-only"> {props.problem.title} (opens in a new tab)</span>
          </a>
          <Button
            variant={completionButtonVariant(props.problem.status)}
            disabled={props.statusPending || props.actionsDisabled}
            aria-busy={props.statusPending}
            aria-label={`${completionButtonLabel(props.problem.status, props.statusPending)}: ${props.problem.title}`}
            onClick={() => props.onToggleCompletion()}
          >
            {completionButtonLabel(props.problem.status, props.statusPending)}
          </Button>
          <details class="problem-row-more relative" onKeyDown={(event) => {
            if (event.key !== "Escape" || !event.currentTarget.open) return;
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector("summary")?.focus();
          }}>
            <summary
              class="ui-button inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center px-2 [&::-webkit-details-marker]:hidden"
              data-variant="ghost"
              aria-label={`More actions for ${props.problem.title}`}
              title="More actions"
            >
              <IconMore class="h-5 w-5" />
            </summary>
            <div class="problem-more-links rounded-control border border-line bg-surface p-2 shadow-panel">
              <a
                class="block min-h-10 rounded-control px-3 py-2 text-sm hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                href={problemEditPath(props.problem.id)}
                aria-label={`Edit ${props.problem.title}`}
              >
                Edit<span class="sr-only"> {props.problem.title}</span>
              </a>
              <button
                type="button"
                aria-label={`Delete ${props.problem.title}`}
                class="block min-h-10 w-full rounded-control px-3 py-2 text-left text-sm text-danger hover:bg-danger-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                onClick={(event) => {
                  const disclosure = event.currentTarget.closest("details");
                  disclosure?.removeAttribute("open");
                  disclosure?.querySelector("summary")?.focus();
                  props.onDelete();
                }}
              >
                Delete<span class="sr-only"> {props.problem.title}</span>
              </button>
            </div>
          </details>
        </div>
      </div>
    </li>
  );
}