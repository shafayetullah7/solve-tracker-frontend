import { cleanup, fireEvent, render } from "@solidjs/testing-library";
import { flush } from "solid-js";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { AppearanceSelector } from "../../components/ui/AppearanceSelector";
import { APPEARANCE_KEY, resolveAppearance, ThemeProvider, validAppearance } from "./appearance";

afterEach(() => { cleanup(); document.documentElement.removeAttribute("data-theme"); });
beforeEach(() => { localStorage.removeItem(APPEARANCE_KEY); document.documentElement.removeAttribute("data-theme"); });

describe("global appearance", () => {
  test("validates preference and resolves system mode", () => {
    expect(validAppearance("invalid")).toBe("system");
    expect(validAppearance("dark")).toBe("dark");
    expect(resolveAppearance("system", true)).toBe("dark");
    expect(resolveAppearance("system", false)).toBe("light");
    expect(resolveAppearance("light", true)).toBe("light");
  });

  test("restores preference and changes the document theme", async () => {
    localStorage.setItem(APPEARANCE_KEY, "dark");
    const view = render(() => <ThemeProvider><AppearanceSelector /></ThemeProvider>);
    await flush();
    const selector = view.getByRole("combobox", { name: "Appearance" });
    expect(selector).toHaveValue("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    fireEvent.change(selector, { target: { value: "light" } });
    await flush();
    expect(localStorage.getItem(APPEARANCE_KEY)).toBe("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  test("keeps multiple selectors synchronized", async () => {
    const view = render(() => <ThemeProvider><AppearanceSelector /><AppearanceSelector /></ThemeProvider>);
    await flush();
    const controls = view.getAllByRole("combobox", { name: "Appearance" });
    fireEvent.change(controls[0]!, { target: { value: "dark" } });
    await flush();
    expect(controls[1]).toHaveValue("dark");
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
      window.dispatchEvent(new StorageEvent("storage", { key: APPEARANCE_KEY, newValue: "light" }));
      await flush();
      expect(view.getByRole("combobox", { name: "Appearance" })).toHaveValue("light");
      expect(document.documentElement).toHaveAttribute("data-theme", "light");
    } finally {
      Object.defineProperty(window, "matchMedia", { configurable: true, value: original });
    }
  });
});
