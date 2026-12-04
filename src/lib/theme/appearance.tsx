import { createContext, createSignal, onSettled, useContext, type ParentProps } from "solid-js";

export const APPEARANCE_KEY = "practice.workspace.appearance";
export type Appearance = "light" | "dark" | "system";
export type EffectiveTheme = "light" | "dark";

/** A fixed, discoverable cycle shared by public and workspace navigation. */
export function nextAppearance(value: Appearance): Appearance {
  return value === "light" ? "dark" : value === "dark" ? "system" : "light";
}

export function validAppearance(value: unknown): Appearance {
  return value === "light" || value === "dark" || value === "system" ? value : "system";
}

export function resolveAppearance(preference: Appearance, systemDark: boolean): EffectiveTheme {
  return preference === "system" ? (systemDark ? "dark" : "light") : preference;
}

type ThemeValue = { appearance: () => Appearance; changeAppearance: (value: Appearance) => void };
const ThemeContext = createContext<ThemeValue>();

export function ThemeProvider(props: ParentProps) {
  // Always render the same value on the server and initial client hydration.
  const [appearance, setAppearance] = createSignal<Appearance>("system");
  let media: MediaQueryList | undefined;
  const apply = (value: Appearance) => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.theme = resolveAppearance(value, media?.matches ?? false);
  };
  function changeAppearance(value: Appearance) {
    const next = validAppearance(value);
    setAppearance(next);
    apply(next);
    try { localStorage.setItem(APPEARANCE_KEY, next); } catch { /* Storage may be blocked. */ }
  }
  onSettled(() => {
    media = window.matchMedia?.("(prefers-color-scheme: dark)");
    let saved: string | null = null;
    try { saved = localStorage.getItem(APPEARANCE_KEY); } catch { /* Private browsing. */ }
    const preference = validAppearance(saved);
    setAppearance(preference);
    apply(preference);
    const systemChange = () => apply(appearance());
    const storageChange = (event: StorageEvent) => {
      if (event.key !== APPEARANCE_KEY && event.key !== null) return;
      const next = validAppearance(event.key === null ? null : event.newValue);
      setAppearance(next);
      apply(next);
    };
    media?.addEventListener?.("change", systemChange);
    window.addEventListener("storage", storageChange);
    return () => {
      media?.removeEventListener?.("change", systemChange);
      window.removeEventListener("storage", storageChange);
    };
  });
  return <ThemeContext value={{ appearance, changeAppearance }}>{props.children}</ThemeContext>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error("ThemeProvider is required for AppearanceSelector.");
  return value;
}
