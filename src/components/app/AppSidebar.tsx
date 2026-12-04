import { useLocation, useNavigate } from "@solidjs/router";
import { createSignal, For, Show } from "solid-js";
import { IconClose, IconLogOut, IconPlus } from "../../icons";
import { isDiscoverFullEnabled } from "../../lib/discover/flag";
import { isLearningGuidesEnabled } from "../../lib/learning/flag";
import { discoverCopy } from "../../lib/discover/copy";
import { resolveSidebarActive } from "../../lib/app/nav-active";
import { buildNavItems } from "../../lib/app/app-sidebar-nav";
import { formatHandleLabel } from "../../lib/auth/user-handle";
import { useAuth } from "../../lib/auth/context";
import { problemNewPath } from "../../lib/problems/paths";
import { paths } from "../../router";
import { PracticeBrandLink } from "../brand/PracticeBrandLink";
import { appHome } from "../../lib/app/product-routes";
import { Button } from "../ui/Button";
import { CreateMenu } from "./CreateMenu";

export type AppSidebarProps = {
  variant: "rail" | "drawer";
  drawerId?: string;
  collapsed?: boolean;
  onClose?: () => void;
};

type SidebarNavLinkProps = {
  href: string;
  label: string;
  active: boolean;
  current?: boolean;
  collapsed?: boolean;
  icon: ReturnType<typeof buildNavItems>[number]["icon"];
  onNavigate?: () => void;
};

function SidebarNavLink(props: SidebarNavLinkProps) {
  return (
    <a
      class={[
        "workspace-nav-link flex min-h-11 items-center rounded-control text-label font-medium text-ink hover:bg-surface-muted",
        props.collapsed ? "justify-center px-1" : "gap-3 px-3",
        props.active && "bg-brand-soft text-brand",
      ]}
      href={props.href}
      data-selected={props.active ? "true" : undefined}
      aria-current={props.current ? "page" : undefined}
      title={props.collapsed ? props.label : undefined}
      onClick={() => props.onNavigate?.()}
    >
      {props.icon({ class: "h-5 w-5 shrink-0" })}
      <span class={props.collapsed ? "sr-only" : "min-w-0 truncate"}>{props.label}</span>
    </a>
  );
}

export function AppSidebar(props: AppSidebarProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const auth = useAuth();
  const [logoutPending, setLogoutPending] = createSignal(false);

  const navItems = () =>
    buildNavItems(
      {
        learningEnabled: isLearningGuidesEnabled(),
        discoverFullEnabled: isDiscoverFullEnabled(),
      },
      discoverCopy("nav.discover"),
    );

  const active = () => resolveSidebarActive(location.pathname);
  const compact = () => props.variant === "rail" && props.collapsed === true;
  const groups = () => [
    { label: "Workspace", items: navItems().filter((item) => item.key === "dashboard" || item.key === "learning" || item.key === "library" || item.key === "topics") },
    { label: "Explore", items: navItems().filter((item) => item.key === "discover") },
    { label: "Account", items: navItems().filter((item) => item.key === "profile") },
  ].filter((group) => group.items.length > 0);

  async function onLogout() {
    if (logoutPending()) return;
    setLogoutPending(true);
    try {
      await auth.logout();
      props.onClose?.();
      navigate(paths.login());
    } finally {
      setLogoutPending(false);
    }
  }

  const onNavigate = () => props.onClose?.();

  return (
    <div
      id={props.drawerId}
      class={[
        "workspace-sidebar-inner flex min-h-0 flex-1 flex-col gap-4",
        compact() ? "p-2" : "p-3",
        props.variant === "rail" && "h-full w-full",
        props.variant === "drawer" && "h-full",
      ]}
    >
      {props.variant === "rail" ? (
        <div class={compact() ? "flex justify-center pb-2" : "px-2 pb-2"}>
          <PracticeBrandLink href={appHome()} size="sidebar" wordmark={!compact()} />
        </div>
      ) : null}

      {props.variant === "drawer" ? (
        <div class="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
          <PracticeBrandLink href={appHome()} size="sidebar" class="min-w-0" />
          <button
            type="button"
            class="workspace-icon-button flex min-h-11 min-w-11 items-center justify-center rounded-control text-ink hover:bg-surface-muted"
            aria-label="Close navigation menu"
            onClick={() => props.onClose?.()}
          >
            <IconClose class="h-5 w-5" />
          </button>
        </div>
      ) : null}

      <Show when={!compact()}>
        <CreateMenu learningEnabled={isLearningGuidesEnabled()} onNavigate={onNavigate} />
      </Show>
      <nav aria-label="Product" class="workspace-nav flex flex-col gap-5">
        <For each={groups()}>
          {(group) => (
            <div class="flex flex-col gap-1">
              <Show when={group.label && !compact()}>
                <p class="workspace-nav-group-label px-3 pb-1 text-muted">{group.label}</p>
              </Show>
              <For each={group.items}>
                {(item) => (
                  <SidebarNavLink
                    href={item.href}
                    label={item.label}
                    icon={item.icon}
                    collapsed={compact()}
                    active={active().section === item.key}
                    current={active().section === item.key && !(item.key === "library" && active().addProblem)}
                    onNavigate={onNavigate}
                  />
                )}
              </For>
            </div>
          )}
        </For>
      </nav>

      <div class="workspace-sidebar-footer mt-auto flex flex-col gap-2 border-t border-line-soft pt-3">
        <Show when={!compact()}>
        <Show when={auth.user()}>
          {(user) => (
            <div class="workspace-account flex min-w-0 items-center gap-2.5 px-1 py-2" aria-label="Signed in as">
              <span aria-hidden="true" class="workspace-account-mark flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft font-semibold text-brand">{Array.from(user().name.trim())[0]?.toUpperCase() || "P"}</span>
              <div class="min-w-0"><p class="truncate text-sm font-semibold text-ink">{user().name}</p><p class="truncate text-xs text-muted">{formatHandleLabel(user().handle)}</p></div>
            </div>
          )}
        </Show>
        <a
          class="ui-button inline-flex w-full items-center justify-center gap-2"
          data-variant="ghost"
          data-active={active().addProblem ? "" : undefined}
          href={problemNewPath()}
          aria-current={active().addProblem ? "page" : undefined}
          onClick={onNavigate}
        >
          <IconPlus class="h-5 w-5 shrink-0" />
          Add problem
        </a>

        </Show>
        <Show when={compact()}>
          <a
            class="workspace-icon-button w-full"
            data-selected={active().addProblem ? "true" : undefined}
            href={problemNewPath()}
            aria-label="Add problem"
            title="Add problem"
            aria-current={active().addProblem ? "page" : undefined}
            onClick={onNavigate}
          >
            <IconPlus class="h-5 w-5 shrink-0" />
          </a>
        </Show>
        <Button
          variant="ghost"
          class={compact() ? "min-h-11 w-full justify-center px-1" : "min-h-11 w-full justify-start gap-3 px-3"}
          disabled={logoutPending()}
          aria-busy={logoutPending()}
          onClick={() => void onLogout()}
        >
          <IconLogOut class="h-5 w-5 shrink-0" />
          <span class={compact() ? "sr-only" : undefined}>{logoutPending() ? "Signing out…" : "Sign out"}</span>
        </Button>
      </div>
    </div>
  );
}