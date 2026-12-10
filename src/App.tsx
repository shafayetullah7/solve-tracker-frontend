import { Title } from "@solidjs/meta";
import { useIsRouting, useLocation } from "@solidjs/router";
import { createEffect, createSignal, onSettled, Show, type ParentProps } from "solid-js";
import { IconClose, IconMenu } from "./icons";
import { RouteBoundary } from "./components/ui/RouteBoundary";
import { PracticeBrandLink } from "./components/brand/PracticeBrandLink";
import { AuthNav } from "./components/auth/AuthNav";
import { AppearanceSelector } from "./components/ui/AppearanceSelector";
import { ThemeProvider } from "./lib/theme/appearance";
import { AuthProvider, useAuth } from "./lib/auth/context";
import { isAuthSurfacePath } from "./lib/auth/forms";
import { paths, Router } from "./router";
import "./App.css";

function AppRouterContent(props: ParentProps) {
  const auth = useAuth();
  const location = useLocation();
  const isRouting = useIsRouting();
  const [mobileMenuOpen, setMobileMenuOpen] = createSignal(false);
  let menuButton: HTMLButtonElement | undefined;
  let menuPanel: HTMLDivElement | undefined;
  const closeMenu = (restoreFocus = false) => {
    setMobileMenuOpen(false);
    if (restoreFocus) queueMicrotask(() => menuButton?.focus());
  };

  createEffect(
    () => location.pathname,
    () => { setMobileMenuOpen(false); },
  );

  onSettled(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && mobileMenuOpen()) {
        event.preventDefault();
        closeMenu(true);
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (!mobileMenuOpen() || !(event.target instanceof Node)) return;
      if (!menuPanel?.contains(event.target) && !menuButton?.contains(event.target)) closeMenu();
    };
    const breakpoint = window.matchMedia("(min-width: 768px)");
    const onBreakpointChange = () => {
      if (!breakpoint.matches || !mobileMenuOpen()) return;
      const hadMenuFocus = menuPanel?.contains(document.activeElement) ?? false;
      closeMenu();
      if (hadMenuFocus) {
        queueMicrotask(() => document.querySelector<HTMLElement>('nav[aria-label="Main navigation"] .workspace-appearance')?.focus());
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    breakpoint.addEventListener("change", onBreakpointChange);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      breakpoint.removeEventListener("change", onBreakpointChange);
    };
  });
  const showGuestNav = () =>
    location.pathname === "/" ||
    /^\/(?:starter-lists|practice-lists|learning-outlines)(?:\/|$)/.test(location.pathname) ||
    ((auth.status() === "anonymous" || auth.status() === "unavailable") &&
      !isAuthSurfacePath(location.pathname));
  /** Full viewport lock is for auth surfaces and `/app` only — guest nav + `h-dvh` clips the landing. */
  const lockViewportHeight = () => !showGuestNav();
  return (
    <div class="flex min-h-0 flex-1 flex-col">
      <Title>Practice</Title>
      <a
        class="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-surface focus:p-4"
        href="#main-content"
      >
        Skip to content
      </a>
      <Show when={isRouting()}>
        <div role="status" aria-label="Loading page" class="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 overflow-hidden bg-brand-soft">
          <div class="h-full w-1/3 animate-pulse bg-brand motion-reduce:animate-none" />
        </div>
      </Show>
      <Show when={showGuestNav()}>
        <nav
          aria-label="Main navigation"
          class="sticky top-0 z-20 shrink-0 border-b border-line-soft bg-surface/95 backdrop-blur-md"
        >
          <div class="relative mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:h-14 sm:gap-3 sm:px-8">
            <PracticeBrandLink href={paths()} class="shrink-0" />
            <div class="ml-auto hidden items-center gap-3 md:flex">
              <a class="ui-button" data-variant="ghost" href="/practice-lists">Practice Lists</a>
              <a class="ui-button" data-variant="ghost" href="/learning-outlines">Learning Outlines</a>
              <AppearanceSelector />
              <AuthNav />
            </div>
            <div class="flex min-w-0 items-center gap-2 md:hidden">
              <AuthNav mode="primary" />
              <button
                ref={menuButton}
                type="button"
                class="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink transition-colors duration-150 hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none"
                aria-label={mobileMenuOpen() ? "Close navigation menu" : "Open navigation menu"}
                aria-expanded={mobileMenuOpen() ? "true" : "false"}
                aria-controls={mobileMenuOpen() ? "guest-mobile-navigation" : undefined}
                onClick={() => {
                  if (mobileMenuOpen()) {
                    closeMenu(true);
                  } else {
                    setMobileMenuOpen(true);
                    requestAnimationFrame(() => {
                      if (!mobileMenuOpen()) return;
                      menuPanel?.querySelector<HTMLElement>("a, button")?.focus();
                    });
                  }
                }}
              >
                <Show when={mobileMenuOpen()} fallback={<IconMenu class="size-5" />}>
                  <IconClose class="size-5" />
                </Show>
              </button>
            </div>
            <Show when={mobileMenuOpen()}>
              <div
                ref={menuPanel}
                id="guest-mobile-navigation"
                class="absolute right-4 top-full mt-2 flex w-[min(18rem,calc(100vw-2rem))] flex-col gap-3 rounded-panel border border-line-soft bg-surface p-4 shadow-panel md:hidden"
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest("a")) closeMenu();
                }}
              >
                <a class="ui-button" data-variant="ghost" href="/practice-lists">Practice Lists</a>
                <a class="ui-button" data-variant="ghost" href="/learning-outlines">Learning Outlines</a>
                <AuthNav mode="secondary" />
                <div class="flex items-center justify-between gap-3">
                  <span class="text-sm font-medium text-muted">Appearance</span>
                  <AppearanceSelector />
                </div>
              </div>
            </Show>
          </div>
        </nav>
      </Show>
      <div
        class={[
          "flex min-h-0 flex-1 flex-col",
          lockViewportHeight() &&
            "min-h-dvh max-h-dvh overflow-hidden max-md:max-h-none max-md:overflow-visible md:h-dvh",
        ]}
      >
        <RouteBoundary>{props.children}</RouteBoundary>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <Router>{(props) => <AppRouterContent>{props.children}</AppRouterContent>}</Router>
      </AuthProvider>
    </ThemeProvider>
  );
}
