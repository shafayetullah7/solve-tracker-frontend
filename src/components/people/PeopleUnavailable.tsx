import { Show } from "solid-js";
import { discoverCopy } from "../../lib/discover/copy";
import { discoverPeoplePath } from "../../lib/discover/paths";
import { publicLearningPath } from "../../lib/learning/paths";

export type PeopleUnavailableProps = {
  /** Public pages offer public places to go; signed-in pages go back to Discover. */
  where: "public" | "app";
};

export function PeopleUnavailable(props: PeopleUnavailableProps) {
  return (
    <div class="mx-auto max-w-lg py-16 text-center">
      <h1 class="text-page font-semibold">{discoverCopy("unavailable.profileTitle")}</h1>
      <p class="mt-3 text-muted">{discoverCopy("unavailable.profileBody")}</p>
      <div class="mt-6 flex flex-wrap justify-center gap-3">
        <Show
          when={props.where === "public"}
          fallback={<a class="ui-button" data-variant="secondary" href={discoverPeoplePath()}>Find people on Discover</a>}
        >
          <a class="ui-button" data-variant="secondary" href={publicLearningPath()}>Browse study guides</a>
          <a class="ui-button" data-variant="ghost" href="/starter-lists">Browse starter lists</a>
        </Show>
      </div>
    </div>
  );
}
