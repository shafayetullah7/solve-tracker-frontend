#!/usr/bin/env node
/**
 * Phase 0 visual baseline snapshots; no production code or dependency changes.
 *
 * Requires a running frontend and an isolated Playwright installation:
 *   PLAYWRIGHT_MODULE=/tmp/practice-visual/node_modules/playwright/index.mjs \
 *   VISUAL_BASE_URL=http://127.0.0.1:3001 \
 *     node scripts/capture-visual-baseline.mjs
 *
 * Optionally provide VISUAL_STORAGE_STATE for authenticated routes. Use a
 * disposable test account: screenshots can contain personal information.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const base = (process.env.VISUAL_BASE_URL ?? "http://127.0.0.1:3001").replace(/\/$/, "");
const output = resolve(process.env.VISUAL_OUTPUT ?? "artifacts/visual-baseline");
const playwrightPath = process.env.PLAYWRIGHT_MODULE;
if (!playwrightPath) throw new Error("PLAYWRIGHT_MODULE is required (isolated Playwright installation)");
const { chromium } = await import(pathToFileURL(resolve(playwrightPath)).href);
const stateFile = process.env.VISUAL_STORAGE_STATE;
const storageState = stateFile ? JSON.parse(await readFile(resolve(stateFile), "utf8")) : undefined;
const viewports = [
  { name: "narrow", width: 320, height: 740 },
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];
const publicRoutes = [
  { name: "landing", path: "/" },
  { name: "login", path: "/login" },
  { name: "register", path: "/register" },
];
const privateRoutes = [
  { name: "dashboard", path: "/app" },
  { name: "guide-library", path: "/app/learning" },
  { name: "problem-library", path: "/app/problems" },
  { name: "topics", path: "/app/topics" },
  { name: "profile", path: "/account" },
];
const results = [];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
try {
  for (const viewport of viewports) {
    for (const appearance of ["light", "dark"]) {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme: appearance,
        reducedMotion: "reduce",
        ...(storageState ? { storageState } : {}),
      });
      // Initialize the existing preference before app scripts and hydration.
      await context.addInitScript((theme) => {
        try { localStorage.setItem("practice.workspace.appearance", theme); } catch {}
      }, appearance);
      try {
        for (const route of [...publicRoutes, ...(storageState ? privateRoutes : [])]) {
          const entry = { route: route.name, viewport: viewport.name, appearance, path: route.path };
          const page = await context.newPage();
          // Keep public captures representative when a backend is not running.
          // Otherwise an unavailable session obscures CTA buttons behind Retry.
          if (!storageState) {
            await page.route("**/api/auth/session", async route => route.fulfill({
              status: 401,
              contentType: "application/json",
              body: JSON.stringify({ code: "UNAUTHENTICATED", message: "Not signed in" }),
            }));
          }
          const errors = [];
          page.on("pageerror", (error) => errors.push(String(error.message ?? error)));
          try {
            const response = await page.goto(base + route.path, { waitUntil: "domcontentloaded", timeout: 20000 });
            await page.locator("body").waitFor({ state: "visible", timeout: 10000 });
            // Give mounted providers, fonts and non-SSR sections a brief chance to settle.
            await page.evaluate(() => document.fonts?.ready);
            if (!storageState && route.name === "landing") {
              await page.getByRole("link", { name: "Register" }).first().waitFor({ timeout: 10000 });
            }
            await page.waitForTimeout(250);
            const actual = new URL(page.url()).pathname;
            if (route.path.startsWith("/app") && !actual.startsWith("/app")) {
              Object.assign(entry, { status: "skipped-auth", destination: actual });
            } else if (route.path === "/account" && actual.startsWith("/login")) {
              Object.assign(entry, { status: "skipped-auth", destination: actual });
            } else {
              const filename = `${route.name}-${viewport.name}-${appearance}.png`;
              await page.screenshot({ path: resolve(output, filename), fullPage: true, animations: "disabled" });
              const metrics = await page.evaluate(() => ({
                documentWidth: document.documentElement.scrollWidth,
                viewportWidth: document.documentElement.clientWidth,
                effectiveTheme: document.documentElement.dataset.theme ?? null,
                heading: document.querySelector("h1")?.textContent?.trim() ?? null,
              }));
              Object.assign(entry, { status: "captured", screenshot: filename, httpStatus: response?.status() ?? null, ...metrics, pageErrors: errors });
            }
          } catch (error) {
            Object.assign(entry, { status: "failed", error: String(error.message ?? error) });
          } finally {
            results.push(entry);
            await page.close();
          }
        }
      } finally { await context.close(); }
    }
  }
} finally { await browser.close(); }
await writeFile(resolve(output, "manifest.json"), JSON.stringify({
  source: "Practice frontend Phase 0 visual baseline",
  base, capturedAt: new Date().toISOString(), authenticated: Boolean(storageState), results,
}, null, 2) + "\n");
for (const item of results) {
  console.log(`${item.status.padEnd(12)} ${item.route.padEnd(17)} ${item.viewport} ${item.appearance}`);
}
const failed = results.filter(item => item.status === "failed");
const unexpected = results.filter(item => item.status === "captured" &&
  (item.documentWidth > item.viewportWidth + 2 || item.pageErrors?.length || item.effectiveTheme !== item.appearance));
if (failed.length || unexpected.length) {
  console.error(`Visual capture has ${failed.length} failures and ${unexpected.length} anomalies; inspect manifest.json`);
  process.exitCode = 1;
}
