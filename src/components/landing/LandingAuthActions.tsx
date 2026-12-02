import { Show } from "solid-js";
import { useAuth } from "../../lib/auth/context";
import { paths } from "../../router";

type Placement = "header" | "hero" | "footer";

/** Public SSR stays session-neutral; the session result only affects client-side actions. */
export function LandingAuthActions(props: { placement: Placement }) {
  const auth = useAuth();
  const header = () => props.placement === "header";
  const hero = () => props.placement === "hero";
  const footer = () => props.placement === "footer";
  const status = () => auth.status();

  return (
    <div class={header() ? "flex flex-wrap items-center gap-2 sm:gap-3" : "flex flex-wrap items-center gap-3"}>
      <Show when={status() === "authenticated"}>
        <a class="ui-button" data-variant="primary" href={paths.app()}>
          {header() ? "Workspace" : "Open workspace"}
        </a>
      </Show>
      <Show when={status() === "anonymous"}>
        <a class="ui-button" data-variant="primary" href={paths.register()}>
          {header() ? "Register" : "Create account"}
        </a>
        <Show when={!footer()}>
          <a class="ui-button" data-variant="secondary" href={paths.login()}>Sign in</a>
        </Show>
      </Show>
      <Show when={status() === "checking" && header()}>
        <a class="ui-button" data-variant="secondary" href="/#landing-features-heading">Explore features</a>
      </Show>
      <Show when={status() === "checking" && hero()}>
        <span class="inline-flex min-h-11 items-center text-sm text-muted" role="status">Checking your session…</span>
      </Show>
      <Show when={status() === "unavailable" && hero()}>
        <div class="flex flex-wrap items-center gap-3">
          <span class="text-sm text-muted" role="status">Couldn't verify your session.</span>
          <button class="ui-button" data-variant="secondary" type="button" onClick={() => void auth.retryBootstrap()}>
            Retry session
          </button>
        </div>
      </Show>
    </div>
  );
}
