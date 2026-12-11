import { Title } from "@solidjs/meta";
import { useIsRouting, useLocation } from "@solidjs/router";
import { Show, type ParentProps } from "solid-js";
import { RouteBoundary } from "./components/ui/RouteBoundary";
import { PublicNavigation } from "./components/public/PublicNavigation";
import { ThemeProvider } from "./lib/theme/appearance";
import { AuthProvider, useAuth } from "./lib/auth/context";
import { isAuthSurfacePath } from "./lib/auth/forms";
import { Router } from "./router";
import "./App.css";

function AppRouterContent(props: ParentProps) {
  const auth = useAuth();
  const location = useLocation();
  const isRouting = useIsRouting();
  const showGuestNav = () =>
    location.pathname === "/" ||
    /^\/(?:starter-lists|practice-lists|learning|learning-outlines|u)(?:\/|$)/.test(location.pathname) ||
    ((auth.status() === "anonymous" || auth.status() === "unavailable") &&
      !isAuthSurfacePath(location.pathname));
  const lockViewportHeight = () =>
    !showGuestNav() && /^\/app(?:\/|$)/.test(location.pathname);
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
        <PublicNavigation />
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
