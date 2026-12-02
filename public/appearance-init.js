/* Runs in <head> before application hydration to prevent a light-theme flash. */
(() => {
  try {
    const preference = localStorage.getItem("practice.workspace.appearance");
    const systemDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
    const dark = preference === "dark" || (preference !== "light" && systemDark);
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  } catch {
    // Storage access may be disallowed. Leave the CSS system-preference fallback active.
  }
})();
