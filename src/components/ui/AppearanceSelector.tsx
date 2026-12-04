import { IconMonitor, IconMoon, IconSun } from "../../icons";
import { nextAppearance, useTheme } from "../../lib/theme/appearance";

/** Shared public and workspace theme control. No menu: one click advances a mode. */
export function AppearanceSelector() {
  const theme = useTheme();
  const label = () => theme.appearance() === "light" ? "Light" : theme.appearance() === "dark" ? "Dark" : "System";
  const nextLabel = () => {
    const next = nextAppearance(theme.appearance());
    return next === "light" ? "Light" : next === "dark" ? "Dark" : "System";
  };
  return (
    <button
      type="button"
      class="workspace-appearance group relative inline-flex size-11 shrink-0 items-center justify-center rounded-control border border-line bg-surface text-ink hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      aria-label={`Appearance: ${label()}. Switch to ${nextLabel()}.`}
      onClick={() => theme.changeAppearance(nextAppearance(theme.appearance()))}
    >
      <span aria-hidden="true">
        {theme.appearance() === "light"
          ? <IconSun class="size-5" />
          : theme.appearance() === "dark"
            ? <IconMoon class="size-5" />
            : <IconMonitor class="size-5" />}
      </span>
      <span
        aria-hidden="true"
        class="pointer-events-none absolute right-0 top-full z-50 mt-2 whitespace-nowrap rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink opacity-0 shadow-panel transition-opacity duration-150 group-hover:opacity-100 group-focus:opacity-100 motion-reduce:transition-none"
      >
        Appearance: {label()}
      </span>
    </button>
  );
}
