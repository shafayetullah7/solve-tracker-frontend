import { Show } from "solid-js";
import { useAuth } from "../../lib/auth/context";
import { loginPathWithReturn } from "../../lib/auth/forms";
import { discoverCopy } from "../../lib/discover/copy";
import { paths } from "../../router";

export function PublicPeopleActions(props: { workspaceHref: string }) {
  const auth = useAuth();

  return (
    <div class="flex flex-wrap gap-2">
      <Show when={auth.status() === "authenticated"}>
        <a class="ui-button" data-variant="primary" href={props.workspaceHref}>
          View in workspace
        </a>
      </Show>
      <Show when={auth.status() === "anonymous" || auth.status() === "unavailable"}>
        <a class="ui-button" data-variant="primary" href={`${paths.register()}?${new URLSearchParams({ next: props.workspaceHref })}`}>
          {discoverCopy("public.signUpToCompare")}
        </a>
        <a class="ui-button" data-variant="secondary" href={loginPathWithReturn(props.workspaceHref, paths.login())}>
          Sign in
        </a>
      </Show>
    </div>
  );
}
