import { useLocation } from "@solidjs/router";
import type { ParentProps } from "solid-js";
import { createEffect, createSignal, onSettled, Show } from "solid-js";
import { IconMenu } from "../../icons";
import { getFocusableElements, handleDrawerTabKeydown } from "../../lib/app/shell-drawer-a11y";
import { appHome } from "../../lib/app/product-routes";
import { workspaceContext } from "../../lib/app/workspace-context";
import { AppSidebar } from "./AppSidebar";
import { WorkspaceDesignLab } from "./WorkspaceDesignLab";
import { AppearanceSelector } from "../ui/AppearanceSelector";
import { IconAction } from "../ui/IconAction";

const DRAWER_ID = "app-shell-drawer";
const DASHBOARD_PATH = appHome();
const SIDEBAR_KEY = "practice.workspace.sidebar";

function readPreference(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writePreference(key: string, value: string) {
  try { localStorage.setItem(key, value); } catch { /* Storage can be unavailable. */ }
}

export function AppShell(props: ParentProps) {
  const location = useLocation();
  const [drawerOpen, setDrawerOpen] = createSignal(false);
  const [collapsed, setCollapsed] = createSignal(false);
  const [labOpen, setLabOpen] = createSignal(false);
  const labAllowed = () => import.meta.env.DEV && location.pathname.replace(/\/$/, "") === DASHBOARD_PATH.replace(/\/$/, "");
  const context = () => workspaceContext(location.pathname);
  const isStudy = () => context().focused;
  const [studySidebarOverride, setStudySidebarOverride] = createSignal<boolean>();
  const sidebarCollapsed = () => isStudy() ? studySidebarOverride() ?? true : collapsed();

  onSettled(() => {
    setCollapsed(readPreference(SIDEBAR_KEY) === "collapsed");
  });

  function toggleSidebar() {
    const next = !sidebarCollapsed();
    if (isStudy()) { setStudySidebarOverride(next); return; }
    setCollapsed(next);
    writePreference(SIDEBAR_KEY, next ? "collapsed" : "expanded");
  }

  let menuButtonRef: HTMLButtonElement | undefined;
  let previousPath: string | undefined;
  let mainRef: HTMLElement | undefined;

  function closeDrawer() {
    setDrawerOpen(false);
    queueMicrotask(() => menuButtonRef?.focus());
  }

  function openDrawer() {
    setDrawerOpen(true);
  }

  createEffect(
    () => ({ path: location.pathname, hash: location.hash, focused: isStudy() }),
    ({ path, hash, focused }) => {
      const changed = previousPath !== undefined && path !== previousPath;
      previousPath = path;
      setDrawerOpen(false);
      setLabOpen(false);
      if (!focused) setStudySidebarOverride(undefined);
      if (changed) {
        if (focused) mainRef?.scrollTo?.({ top: 0 });
        if (!hash) requestAnimationFrame(() => { if (location.pathname === path) mainRef?.focus({ preventScroll: true }); });
      }
    },
  );

  onSettled(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && drawerOpen()) {
        event.preventDefault();
        closeDrawer();
        return;
      }
      if (!drawerOpen()) return;
      const panel = document.getElementById(DRAWER_ID);
      if (panel) handleDrawerTabKeydown(event, panel);
    }
    const desktop = window.matchMedia?.("(min-width: 768px)");
    const onDesktop = () => { if (desktop?.matches && drawerOpen()) { setDrawerOpen(false); queueMicrotask(() => document.getElementById("main-content")?.focus()); } };
    desktop?.addEventListener?.("change", onDesktop);
    window.addEventListener("keydown", onKeyDown);
    return () => { window.removeEventListener("keydown", onKeyDown); desktop?.removeEventListener?.("change", onDesktop); };
  });

  createEffect(
    () => drawerOpen(),
    (open) => {
      if (!open) return;
      const id = requestAnimationFrame(() => {
        const panel = document.getElementById(DRAWER_ID);
        const focusable = panel ? getFocusableElements(panel)[0] : undefined;
        (focusable ?? panel)?.focus();
      });
      return () => cancelAnimationFrame(id);
    },
  );

  return (
    <div class="workspace-shell flex h-dvh max-h-dvh min-h-0 w-full flex-1 flex-col overflow-hidden md:flex-row" data-sidebar={sidebarCollapsed() ? "collapsed" : "expanded"}>
      <a class="workspace-skip-link" href="#main-content" inert={drawerOpen()} onClick={(event) => { event.preventDefault(); mainRef?.focus(); }}>Skip to main content</a>
      <aside
        class="workspace-sidebar sticky top-0 z-10 hidden h-dvh max-h-dvh shrink-0 flex-col overflow-y-auto overscroll-y-contain border-r border-line bg-surface md:flex"
        id="workspace-desktop-sidebar"
        inert={drawerOpen()}
        aria-label="Sidebar"
      >
        <AppSidebar variant="rail" collapsed={sidebarCollapsed()} />
      </aside>

      <Show when={drawerOpen()}>
        <div class="fixed inset-0 z-40 md:hidden" aria-hidden="false">
          <button
            type="button"
            class="absolute inset-0 bg-black/50"
            aria-label="Dismiss navigation overlay"
            tabindex={-1}
            onClick={closeDrawer}
          />
          <div
            id={DRAWER_ID}
            role="dialog"
            tabindex="-1"
            aria-modal="true"
            aria-label="Navigation menu"
            class="workspace-drawer absolute inset-y-0 left-0 z-50 max-w-full overflow-y-auto bg-surface"
          >
            <AppSidebar variant="drawer" onClose={closeDrawer} />
          </div>
        </div>
      </Show>

      <div inert={drawerOpen()} class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <header class="workspace-header flex shrink-0 items-center justify-between gap-3 px-4 md:px-6">
          <div class="flex min-w-0 items-center gap-2">
            <button ref={menuButtonRef} type="button" class="workspace-icon-button shrink-0 md:hidden" aria-label="Open navigation menu" aria-expanded={drawerOpen() ? "true" : "false"} aria-controls={drawerOpen() ? DRAWER_ID : undefined} onClick={openDrawer}><IconMenu class="h-5 w-5" /></button>
            <div class="hidden md:block">
              <IconAction
                class="workspace-icon-button"
                label={sidebarCollapsed() ? "Expand sidebar" : "Collapse sidebar"}
                aria-expanded={!sidebarCollapsed()}
                aria-controls="workspace-desktop-sidebar"
                onClick={toggleSidebar}
              >
                <IconMenu class="h-5 w-5" />
              </IconAction>
            </div>
            <div class="workspace-context-label min-w-0" aria-label="Current workspace section">
              <span class="truncate font-semibold text-ink">{context().section}</span>
              <Show when={context().detail}>{(detail) => <><span aria-hidden="true" class="workspace-context-divider">/</span><span class="truncate text-muted">{detail()}</span></>}</Show>
            </div>
            {labAllowed() && (
              <button type="button" class="workspace-lab-toggle rounded-control px-2 py-2 text-xs font-medium text-brand hover:bg-surface-muted" aria-pressed={labOpen() ? "true" : "false"} onClick={() => setLabOpen(!labOpen())}>
                {labOpen() ? "Exit design lab" : "Design lab"}
              </button>
            )}
          </div>
          <AppearanceSelector />
        </header>
        <main
          ref={mainRef}
          id="main-content"
          tabindex="-1"
          class="workspace-main flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto overscroll-y-contain outline-none"
        >
          <Show when={labAllowed() && labOpen()} fallback={props.children}>
            <WorkspaceDesignLab />
          </Show>
        </main>
      </div>
    </div>
  );
}