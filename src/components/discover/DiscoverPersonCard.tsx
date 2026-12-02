import { IconFlame } from "../../icons";
import type { DiscoverPersonCard as Card } from "../../lib/api/modules/discover.api";
import { discoverCopy } from "../../lib/discover/copy";
import { peopleComparePath, peopleProfilePath } from "../../lib/people/paths";
import { DiscoverReasonLine } from "./DiscoverReasonLine";

export type DiscoverPersonCardProps = {
  person: Card;
  compareFocus?: "cadence" | "topics";
};

export function DiscoverPersonCard(props: DiscoverPersonCardProps) {
  const p = () => props.person;
  return (
    <article class="discover-person-card flex min-w-0 snap-start flex-col gap-3 rounded-panel border border-line bg-surface p-4">
      <div class="flex items-center gap-3">
        {p().avatarUrl ? (
          <img src={p().avatarUrl} alt="" class="h-10 w-10 shrink-0 rounded-full object-cover" />
        ) : (
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface-muted text-label font-medium">
            {p().name.slice(0, 1)}
          </div>
        )}
        <div class="min-w-0">
          <p class="truncate text-label font-medium text-ink">{p().name}</p>
          <p class="break-all text-caption text-muted">@{p().handle}</p>
        </div>
      </div>
      <p class="flex flex-wrap items-center gap-1 text-caption text-muted">
        <span>{p().solved} solved ·</span>
        <IconFlame class="size-4" />
        <span>{p().streakDays}</span>
        {p().practiceGoal ? <span>· {p().practiceGoal}</span> : null}
      </p>
      <DiscoverReasonLine text={p().reason.text} />
      <div class="mt-auto flex flex-wrap gap-2">
        <a href={peopleProfilePath(p().handle)} class="ui-button flex-1" data-variant="secondary">
          {discoverCopy("card.view")}
        </a>
        <a
          href={peopleComparePath(p().handle, { focus: props.compareFocus })}
          class="ui-button flex-1" data-variant="secondary"
        >
          {discoverCopy("card.compare")}
        </a>
      </div>
    </article>
  );
}