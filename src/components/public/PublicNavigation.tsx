import { useLocation } from "@solidjs/router";
import { createEffect, createSignal, For, onSettled, Show } from "solid-js";
import { IconClose, IconMenu } from "../../icons";
import { publicPracticeListsPath } from "../../lib/discover/paths";
import { publicLearningPath } from "../../lib/learning/paths";
import { paths } from "../../router";
import { AuthNav } from "../auth/AuthNav";
import { PracticeBrandLink } from "../brand/PracticeBrandLink";
import { AppearanceSelector } from "../ui/AppearanceSelector";
import { PublicFrame } from "./PublicFrame";

const links = [
  { label: "Problems", href: publicPracticeListsPath(), section: /^\/(?:practice-lists|starter-lists)(?:\/|$)/ },
  { label: "Learning", href: publicLearningPath(), section: /^\/learning(?:\/|$)/ },
];

function PublicNavigationLinks(props: { mobile?: boolean }) {
  const location = useLocation();
  return (
    <For each={links}>
      {(link) => (
        <a
          href={link.href}
          aria-current={location.pathname.replace(/\/$/, "") === link.href
            ? "page"
            : link.section.test(location.pathname) ? "location" : undefined}
          class={[
            "inline-flex min-h-11 items-center font-medium text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand aria-[current]:text-ink",
            props.mobile
              ? "rounded-control px-3 hover:bg-surface-muted aria-[current]:bg-brand-soft"
              : "underline-offset-8 hover:underline aria-[current]:underline",
          ]}
        >
          {link.label}
        </a>
      )}
    </For>
  );
}

export function PublicNavigation() {
  const location = useLocation();
  let appearanceGroup: HTMLDivElement | undefined;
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
        queueMicrotask(() => appearanceGroup?.querySelector("button")?.focus());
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
  return (
    <nav aria-label="Main navigation" class="sticky top-0 z-20 shrink-0 border-b border-line-soft bg-surface/95 backdrop-blur-md">
      <PublicFrame class="relative flex h-16 items-center justify-between gap-3 md:h-14">
        <div class="flex min-w-0 items-center gap-8">
          <PracticeBrandLink href={paths()} class="shrink-0" />
          <div class="hidden items-center gap-6 text-sm md:flex">
            <PublicNavigationLinks />
          </div>
        </div>
        <div ref={appearanceGroup} class="hidden shrink-0 items-center gap-3 md:flex">
          <AppearanceSelector />
          <AuthNav />
        </div>
        <div class="flex shrink-0 items-center gap-2 md:hidden">
          <AuthNav mode="compact" />
          <button
            ref={menuButton}
            type="button"
            class="inline-flex size-11 shrink-0 items-center justify-center rounded-control text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            aria-label={mobileMenuOpen() ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen() ? "true" : "false"}
            aria-controls={mobileMenuOpen() ? "guest-mobile-navigation" : undefined}
            onClick={() => {
              if (mobileMenuOpen()) {
                closeMenu(true);
                return;
              }
              setMobileMenuOpen(true);
              requestAnimationFrame(() => {
                if (mobileMenuOpen()) menuPanel?.querySelector<HTMLElement>("a, button")?.focus();
              });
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
            class="absolute inset-x-4 top-full mt-2 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-panel border border-line-soft bg-surface p-3 shadow-panel sm:inset-x-6 md:hidden"
            onClick={(event) => {
              if (event.target instanceof Element && event.target.closest("a")) closeMenu(true);
            }}
          >
            <div class="flex flex-col gap-1">
              <PublicNavigationLinks mobile />
            </div>
            <div class="mt-2 space-y-2 border-t border-line-soft pt-2">
              <AuthNav mode="menu" />
              <div class="flex items-center justify-between gap-3 px-3">
                <span class="text-sm font-medium text-muted">Appearance</span>
                <AppearanceSelector />
              </div>
            </div>
          </div>
        </Show>
      </PublicFrame>
    </nav>
  );
}
