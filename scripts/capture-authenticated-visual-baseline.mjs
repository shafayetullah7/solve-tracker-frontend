/**
 * Phase 0 screenshots against the existing disposable PostgreSQL acceptance
 * session. Called only when VISUAL_BASELINE_OUTPUT is configured.
 * No personal accounts or persisted secrets are used.
 */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

export async function captureAuthenticatedBaseline({ browser, storageState, base, guideId, nodeId, output }) {
  const destination = resolve(output);
  await mkdir(destination, { recursive: true });
  const routes = [
    { name: "dashboard", path: "/app" },
    { name: "guide-library", path: "/app/learning" },
    { name: "guide-details", path: `/app/learning/${guideId}` },
    { name: "problem-library", path: "/app/problems" },
    { name: "topics", path: "/app/topics" },
    { name: "profile", path: "/account" },
    { name: "study-reader", path: `/app/learning/${guideId}/study/${nodeId}` },
    { name: "guide-editor", path: `/app/learning/${guideId}/edit/${nodeId}` },
  ];
  const manifest = [];
  for (const viewport of [
    { label: "desktop", width: 1440, height: 900 },
    { label: "narrow", width: 320, height: 740 },
    { label: "mobile", width: 390, height: 844 },
  ]) {
    for (const appearance of ["light", "dark"]) {
      const context = await browser.newContext({
        storageState,
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme: appearance,
        reducedMotion: "reduce",
      });
      await context.addInitScript((preference) => {
        try { localStorage.setItem("practice.workspace.appearance", preference); } catch {}
      }, appearance);
      try {
        for (const route of routes) {
          const page = await context.newPage();
          const errors = [];
          page.on("pageerror", error => errors.push(String(error.message ?? error)));
          try {
            const response = await page.goto(base + route.path, {
              waitUntil: "domcontentloaded", timeout: 20000,
            });
            await page.locator("body").waitFor({ state: "visible", timeout: 12000 });
            await page.locator(".workspace-shell").waitFor({ state: "visible", timeout: 12000 });
            await page.evaluate(() => document.fonts?.ready);
            await page.waitForTimeout(300);
            const finalPath = new URL(page.url()).pathname;
            if (finalPath.startsWith("/login") || finalPath.startsWith("/register")) {
              throw new Error(`Authentication was lost at ${route.path}, reached ${finalPath}`);
            }
            const filename = `${route.name}-${viewport.label}-${appearance}.png`;
            await page.screenshot({
              path: resolve(destination, filename),
              fullPage: true,
              animations: "disabled",
            });
            const metrics = await page.evaluate(() => {
              const main = document.querySelector(".workspace-main");
              return {
                documentWidth: document.documentElement.scrollWidth,
                viewportWidth: document.documentElement.clientWidth,
                effectiveTheme: document.documentElement.dataset.theme ?? null,
                mainScrollWidth: main?.scrollWidth ?? null,
                mainClientWidth: main?.clientWidth ?? null,
                mainScrollableHeight: main ? main.scrollHeight - main.clientHeight : null,
              };
            });
            manifest.push({
              route: route.name, viewport: viewport.label, appearance,
              path: route.path, screenshot: filename, status: "captured",
              httpStatus: response?.status() ?? null, ...metrics, pageErrors: [...errors],
            });
            // A fullPage capture cannot see content below an internally scrolled
            // workspace. Record a second screenshot of those high-value surfaces.
            if (route.name === "dashboard" || route.name === "guide-editor") {
              const distance = await page.locator(".workspace-main").evaluate((main) => {
                const travel = Math.max(0, main.scrollHeight - main.clientHeight);
                main.scrollTop = travel;
                return travel;
              });
              if (distance > 0) {
                await page.waitForTimeout(120);
                const scrolled = `${route.name}-${viewport.label}-${appearance}-scrolled.png`;
                await page.screenshot({
                  path: resolve(destination, scrolled),
                  animations: "disabled",
                });
                manifest.push({
                  route: route.name, viewport: viewport.label, appearance,
                  path: route.path, screenshot: scrolled, status: "captured-scrolled",
                  scrollDistance: distance, pageErrors: [...errors],
                });
              }
            }
          } finally { await page.close(); }
        }
      } finally { await context.close(); }
    }
  }
  await writeFile(resolve(destination, "manifest.json"), JSON.stringify({
    source: "Practice Phase 0 disposable authenticated screenshots",
    timestamp: new Date().toISOString(), results: manifest,
  }, null, 2) + "\n");
  const anomalies = manifest.filter(item =>
    item.pageErrors.length ||
    (item.documentWidth != null && item.documentWidth > item.viewportWidth + 2) ||
    (item.effectiveTheme != null && item.effectiveTheme !== item.appearance));
  if (anomalies.length) throw new Error(`Authenticated visual baseline found ${anomalies.length} browser anomalies`);
  console.log(`Phase 0 authenticated baseline: ${manifest.length} screenshots saved under ${destination}`);
}
