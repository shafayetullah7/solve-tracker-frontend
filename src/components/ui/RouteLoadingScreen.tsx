import { dynamic } from "@solidjs/web";
import { PracticeMark } from "../brand/PracticeMark";

export type RouteLoadingScreenProps = {
  class?: string;
  /** When true, sets id="main-content" for skip-link and shell parity. */
  mainContent?: boolean;
};

/** Full-route wait: centered brand mark; status semantics are preserved. */
export function RouteLoadingScreen(props: RouteLoadingScreenProps) {
  const ownsMain = () => props.mainContent !== false;
  const Root = dynamic(() => (ownsMain() ? "main" : "div"));
  return (
    <Root
      id={ownsMain() ? "main-content" : undefined}
      class={["flex min-h-0 flex-1 items-center justify-center", props.class]}
      role="status"
      aria-label="Loading"
    >
      <PracticeMark class="h-24 w-24 text-brand opacity-25 sm:h-28 sm:w-28" />
    </Root>
  );
}
