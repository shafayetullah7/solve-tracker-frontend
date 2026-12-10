import { Show } from "solid-js";
import { useAuth } from "../../lib/auth/context";
import { paths } from "../../router";

export function AuthNav(props: { mode?: "compact" | "menu" }) {
  const auth = useAuth();
  return (
    <>
      <Show when={props.mode !== "menu" && auth.status() === "anonymous"}>
        <a class="ui-button" data-variant="secondary" href={paths.login()}>Sign in</a>
      </Show>
      <Show when={props.mode !== "compact" && auth.status() === "anonymous"}>
        <a class={["ui-button", props.mode === "menu" && "w-full"]} data-variant="primary" href={paths.register()}>Register</a>
      </Show>
      <Show when={props.mode !== "menu" && auth.status() === "authenticated"}>
        <a class="ui-button" data-variant="primary" href={paths.app()}>Workspace</a>
      </Show>
      <Show when={!props.mode && auth.status() === "checking"}>
        <a class="ui-button" data-variant="secondary" href="/#landing-features-heading">Explore features</a>
      </Show>
    </>
  );
}
