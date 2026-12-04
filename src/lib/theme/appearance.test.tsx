import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AppearanceSelector } from "../../components/ui/AppearanceSelector";
import {
  APPEARANCE_KEY,
  nextAppearance,
  resolveAppearance,
  ThemeProvider,
  validAppearance,
} from "./appearance";

afterEach(() => { cleanup(); document.documentElement.removeAttribute("data-theme"); });
beforeEach(() => { localStorage.removeItem(APPEARANCE_KEY); document.documentElement.removeAttribute("data-theme"); });

describe("global appearance", () => {
  test("validates preferences and resolves system mode", () => {
    expect(validAppearance("invalid")).toBe("system");
    expect(validAppearance("dark")).toBe("dark");
    expect(resolveAppearance("system", true)).toBe("dark");
    expect(resolveAppearance("system", false)).toBe("light");
    expect(resolveAppearance("light", true)).toBe("light");
    expect(nextAppearance("light")).toBe("dark");
    expect(nextAppearance("dark")).toBe("system");
    expect(nextAppearance("system")).toBe("light");
  });

  test("restores a preference and cycles through all three modes with a current-mode tooltip", async () => {
    localStorage.setItem(APPEARANCE_KEY, "light");
    const view = render(() => <ThemeProvider><AppearanceSelector /></ThemeProvider>);
    await flush();
    const button = view.getByRole("button", { name: "Appearance: Light. Switch to Dark." });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveTextContent("Appearance: Light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");

    fireEvent.click(button);
    await flush();
    expect(button).toHaveAccessibleName("Appearance: Dark. Switch to System.");
    expect(button).toHaveTextContent("Appearance: Dark");
    expect(localStorage.getItem(APPEARANCE_KEY)).toBe("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");

    fireEvent.click(button);
    await flush();
    expect(button).toHaveAccessibleName("Appearance: System. Switch to Light.");
    expect(localStorage.getItem(APPEARANCE_KEY)).toBe("system");

    fireEvent.click(button);
    await flush();
    expect(button).toHaveAccessibleName("Appearance: Light. Switch to Dark.");
    expect(localStorage.getItem(APPEARANCE_KEY)).toBe("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  test("keeps public and dashboard controls synchronized", async () => {
    const view = render(() => <ThemeProvider><AppearanceSelector /><AppearanceSelector /></ThemeProvider>);
    await flush();
    const controls = view.getAllByRole("button", { name: /Appearance:/ });
    fireEvent.click(controls[0]!);
    await flush();
    expect(controls[1]).toHaveAccessibleName("Appearance: Light. Switch to Dark.");
    fireEvent.click(controls[1]!);
    await flush();
    expect(controls[0]).toHaveAccessibleName("Appearance: Dark. Switch to System.");
  });

  test("responds to system changes and preference changes from another tab", async () => {
    const listeners = new Map<string, (event: Event) => void>();
    const media = {
      matches: false,
      addEventListener: vi.fn((name: string, handler: (event: Event) => void) => listeners.set(name, handler)),
      removeEventListener: vi.fn((name: string) => listeners.delete(name)),
    };
    const original = window.matchMedia;
    Object.defineProperty(window, "matchMedia", { configurable: true, value: () => media });
    try {
      const view = render(() => <ThemeProvider><AppearanceSelector /></ThemeProvider>);
      await flush();
      expect(document.documentElement).toHaveAttribute("data-theme", "light");
      media.matches = true;
      listeners.get("change")?.(new Event("change"));
      expect(document.documentElement).toHaveAttribute("data-theme", "dark");
      expect(view.getByRole("button", { name: "Appearance: System. Switch to Light." })).toBeInTheDocument();
      window.dispatchEvent(new StorageEvent("storage", { key: APPEARANCE_KEY, newValue: "light" }));
      await flush();
      expect(view.getByRole("button", { name: "Appearance: Light. Switch to Dark." })).toBeInTheDocument();
      expect(document.documentElement).toHaveAttribute("data-theme", "light");
    } finally {
      Object.defineProperty(window, "matchMedia", { configurable: true, value: original });
    }
  });
});
