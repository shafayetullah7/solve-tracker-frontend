import { IconMonitor, IconMoon, IconSun } from "../../icons";
import { useTheme, type Appearance } from "../../lib/theme/appearance";

export function AppearanceSelector() {
  const theme = useTheme();
  return (
    <label class="inline-flex min-w-0 shrink-0 items-center gap-2 text-sm text-muted">
      <span class="sr-only lg:not-sr-only">Appearance</span>
      <span class="flex shrink-0 items-center" aria-hidden="true">{theme.appearance() === "light" ? <IconSun class="size-4" /> : theme.appearance() === "dark" ? <IconMoon class="size-4" /> : <IconMonitor class="size-4" />}</span>
      <select
        aria-label="Appearance"
        class="workspace-appearance min-h-11 max-w-28 rounded-control border border-line bg-surface px-2 text-sm text-ink"
        value={theme.appearance()}
        onChange={(event) => theme.changeAppearance(event.currentTarget.value as Appearance)}
      >
        <option value="system">System</option>
        <option value="light">Light</option>
        <option value="dark">Dark</option>
      </select>
    </label>
  );
}
