import { useTheme, type Appearance } from "../../lib/theme/appearance";

export function AppearanceSelector() {
  const theme = useTheme();
  return (
    <label class="inline-flex min-w-0 shrink-0 items-center gap-2 text-sm text-muted">
      <span class="sr-only lg:not-sr-only">Appearance</span>
      <span class="text-base" aria-hidden="true">{theme.appearance() === "light" ? "☀" : theme.appearance() === "dark" ? "☾" : "◫"}</span>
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
