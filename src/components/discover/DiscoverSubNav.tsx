import { useLocation } from "@solidjs/router";
import { discoverCopy } from "../../lib/discover/copy";
import {
  discoverForYouPath,
  discoverPeoplePath,
  discoverTopicsPath,
} from "../../lib/discover/paths";

export function DiscoverSubNav() {
  const location = useLocation();
  const path = () => location.pathname.replace(/\/$/, "");

  return (
    <nav class="flex flex-wrap gap-1 border-b border-line-soft pb-1" aria-label="Discover">
      <a
        class={[
          "inline-flex min-h-11 items-center rounded-control border-b-2 px-3 py-2 text-label font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none",
          path() === discoverForYouPath() ? "border-brand bg-brand-soft text-brand" : "border-transparent text-muted hover:bg-surface-muted hover:text-ink",
        ]}
        href={discoverForYouPath()}
        aria-current={path() === discoverForYouPath() ? "page" : undefined}
      >
        {discoverCopy("nav.forYou")}
      </a>
      <a
        class={[
          "inline-flex min-h-11 items-center rounded-control border-b-2 px-3 py-2 text-label font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none",
          path() === discoverPeoplePath() ? "border-brand bg-brand-soft text-brand" : "border-transparent text-muted hover:bg-surface-muted hover:text-ink",
        ]}
        href={discoverPeoplePath()}
        aria-current={path() === discoverPeoplePath() ? "page" : undefined}
      >
        {discoverCopy("nav.people")}
      </a>
      <a
        class={[
          "inline-flex min-h-11 items-center rounded-control border-b-2 px-3 py-2 text-label font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none",
          path() === discoverTopicsPath() || path().startsWith(`${discoverTopicsPath()}/`)
            ? "border-brand bg-brand-soft text-brand"
            : "border-transparent text-muted hover:bg-surface-muted hover:text-ink",
        ]}
        href={discoverTopicsPath()}
        aria-current={
          path() === discoverTopicsPath() || path().startsWith(`${discoverTopicsPath()}/`)
            ? "page"
            : undefined
        }
      >
        {discoverCopy("nav.topics")}
      </a>
    </nav>
  );
}