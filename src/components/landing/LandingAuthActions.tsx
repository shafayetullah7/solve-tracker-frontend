import { Show } from "solid-js";
import { useAuth } from "../../lib/auth/context";
import { paths } from "../../router";

type Placement = "header" | "hero" | "footer";

/** Public HTML stays session-neutral until client session bootstrap resolves. */
export function LandingAuthActions(props: { placement: Placement }) {
  const auth = useAuth();
  const header = () => props.placement === "header";
  const status = () => auth.status();
  return (
    <div class={header() ? "flex flex-wrap items-center gap-2 sm:gap-3" : "flex flex-wrap items-center gap-3"}>
      <Show when={status() === "authenticated"}>
        <a class="ui-button" data-variant="primary" href={paths.app()}>Open workspace</a>
      </Show>
      <Show when={status() === "anonymous"}>
        <a class="ui-button" data-variant="primary" href={paths.register()}>{header() ? "Register" : "Create account"}</a>
        <a class="ui-button" data-variant="secondary" href={paths.login()}>Sign in</a>
      </Show>
      <Show when={status() === "checking"}>
        <span class="inline-flex min-h-11 items-center text-sm text-muted" role="status">Checking session…</span>
      </Show>
      <Show when={status() === "unavailable"}>
        <button class="ui-button" data-variant="secondary" type="button" onClick={() => void auth.retryBootstrap()}>
          Retry session
        </button>
      </Show>
    </div>
  );
}
