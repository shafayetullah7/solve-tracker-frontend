#!/usr/bin/env node
/**
 * Real Chromium acceptance of the production landing page, using mocked
 * API responses. Does not require a backend or test credentials.
 *
 * Install browser tools separately (keeps them out of the app lockfile):
 *   npm install --prefix /tmp/practice-browser-qa --no-save playwright@1.65.1
 *   node /tmp/practice-browser-qa/node_modules/playwright/cli.js install chromium --with-deps
 *   node scripts/verify-landing-browser.mjs
 */
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const moduleFile = process.env.PLAYWRIGHT_MODULE ??
  "/tmp/practice-browser-qa/node_modules/playwright/index.mjs";
const { chromium } = await import(pathToFileURL(moduleFile).href);
const baseURL = process.env.LANDING_BROWSER_URL ?? "http://127.0.0.1:3001";
const captures = "artifacts/landing-browser";
await mkdir(captures, { recursive: true });

const browser = await chromium.launch({
  headless: true, args: ["--no-sandbox"], executablePath: process.env.CHROME_EXECUTABLE_PATH,
});
const failures = [];
let passed = 0;

function check(condition, message) {
  assert.ok(condition, message);
}
async function scenario(name, run) {
  try {
    await run();
    passed += 1;
    console.log("ok " + name);
  } catch (error) {
    failures.push({ name, message: String(error?.stack ?? error) });
    console.error("FAIL " + name + ": " + String(error?.message ?? error));
  }
}
async function openPage({ width = 1280, height = 900, scheme = "light", session = "anonymous" } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: scheme,
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat|uncaught|not defined/i.test(message.text())) {
      errors.push(message.text());
    }
  });
  await page.route("**/auth/session", async (route) => {
    if (session === "authenticated") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user: { id: "acceptance-user", name: "Test Learner", email: "learner@example.test", handle: "test-learner" },
          account: { googleLinked: false, hasPassword: true },
        }),
      });
    } else if (session === "unavailable") {
      await route.abort("failed");
    } else {
      await route.fulfill({
        status: 401,
        contentType: "application/json",
        body: JSON.stringify({ code: "UNAUTHENTICATED", message: "Not signed in" }),
      });
    }
  });
  await page.goto(baseURL + "/", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { level: 1 }).waitFor();
  return { context, page, errors };
}
async function noHorizontalOverflow(page, label) {
  const metrics = await page.evaluate(() => ({
    viewport: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  check(metrics.scroll <= metrics.viewport + 2 && metrics.body <= metrics.viewport + 2,
    label + " horizontal overflow: " + JSON.stringify(metrics));
}
async function noBrowserErrors(errors, label) {
  check(errors.length === 0, label + " browser errors: " + errors.join("; "));
}

try {
  // Responsive, authenticated and anonymous behavior in real browser layouts.
  for (const width of [320, 375, 390, 430, 640, 767, 768, 1024, 1440]) {
    for (const scheme of ["light", "dark"]) {
      await scenario("anonymous " + width + "px " + scheme, async () => {
        const { context, page, errors } = await openPage({ width, scheme });
        try {
          const guestNav = page.getByRole("navigation", { name: "Main navigation" });
          await guestNav.getByRole("link", { name: "Sign in", exact: true }).waitFor();
          if (width < 768) {
            const toggle = guestNav.getByRole("button", { name: "Open navigation menu" });
            check(await toggle.count() === 1, "mobile toggle missing");
            const headerRows = await guestNav.evaluate((nav) => {
              const brand = nav.querySelector("a[aria-label='Practice home'], a[href='/']");
              const toggle = nav.querySelector('button[aria-label="Open navigation menu"]');
              if (!brand || !toggle) return false;
              const b = brand.getBoundingClientRect();
              const t = toggle.getBoundingClientRect();
              return Math.abs((b.top + b.bottom) / 2 - (t.top + t.bottom) / 2) <= 8;
            });
            check(headerRows, "mobile header controls are not aligned on one row");

            check(await guestNav.getByRole("link", { name: "Register" }).count() === 0, "closed mobile menu exposes Register");
            await toggle.click();
            const panel = page.locator("#guest-mobile-navigation");
            await panel.waitFor();
            await panel.getByRole("link", { name: "Register" }).waitFor();
            check(await panel.getByRole("link", { name: "Sign in" }).count() === 0, "Sign in repeated inside the menu");
            assert.deepEqual(await panel.getByRole("link").allTextContents(), ["Problems", "Learning", "Register"]);
            const rows = await Promise.all(["Problems", "Learning"].map(name => panel.getByRole("link", { name }).boundingBox()));
            check(rows.every(row => row?.height >= 44) && rows[0]?.width === rows[1]?.width, "mobile navigation rows must be full-width tap targets");
            check(await guestNav.getByRole("button", { name: /^Appearance:/ }).count() === 1, "mobile appearance missing");
            check(await guestNav.getByRole("button", { name: "Close navigation menu" }).getAttribute("aria-expanded") === "true", "menu expanded state incorrect");
            await page.waitForFunction(() => { const panel = document.getElementById("guest-mobile-navigation"); return Boolean(panel?.contains(document.activeElement)); });
            await noHorizontalOverflow(page, "expanded mobile menu " + width);
            await page.keyboard.press("Escape");
            check(await panel.count() === 0, "Escape failed to close menu");
            check(await toggle.evaluate((element) => element === document.activeElement), "Escape did not restore focus");
          } else {
            check(await guestNav.getByRole("button", { name: "Open navigation menu" }).count() === 0, "unexpected desktop menu toggle");
            assert.deepEqual(await guestNav.getByRole("link").allTextContents(), ["practice.", "Problems", "Learning", "Sign in", "Register"]);
            const problems = guestNav.getByRole("link", { name: "Problems", exact: true });
            const learning = guestNav.getByRole("link", { name: "Learning", exact: true });
            check(await problems.getAttribute("data-variant") === null && await learning.getAttribute("data-variant") === null, "navigation links look like account buttons");
          }
          check(await page.getByRole("link", { name: "Sign in" }).count() >= 1, "guest sign-in link missing");
          check(await page.getByRole("heading", { name: "Your learning, your choice" }).count() === 1, "privacy heading missing");
          check(await page.getByRole("link", { name: /AtCoder.*opens in a new tab/ }).count() === 1, "featured judge missing");
          check(await page.getByRole("link", { name: /SPOJ.*opens in a new tab/ }).count() === 0,
            "full list was loaded without visitor action");
          await noHorizontalOverflow(page, width + "px " + scheme);
          await noBrowserErrors(errors, "anonymous " + width + "px");
          if (width === 390 || width === 1440) {
            await page.screenshot({ path: captures + "/anonymous-" + width + "-" + scheme + ".png", fullPage: true });
          }
        } finally { await context.close(); }
      });
    }
  }

  await scenario("mobile menu theme, outside click and resize", async () => {
    const { context, page, errors } = await openPage({ width: 390 });
    try {
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      await nav.getByRole("link", { name: "Sign in", exact: true }).waitFor();
      await nav.getByRole("button", { name: "Open navigation menu" }).click();
      const mobileAppearance = page.locator("#guest-mobile-navigation").getByRole("button", { name: /^Appearance:/ });
      await mobileAppearance.click(); // System -> Light
      await mobileAppearance.click(); // Light -> Dark
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await page.mouse.click(4, 95);
      check(await page.locator("#guest-mobile-navigation").count() === 0, "outside click did not dismiss the menu");
      await nav.getByRole("button", { name: "Open navigation menu" }).click();
      await page.setViewportSize({ width: 768, height: 900 });
      await page.locator("#guest-mobile-navigation").waitFor({ state: "detached" });
      check(await nav.getByRole("button", { name: "Appearance: Dark. Switch to System." }).count() === 1, "theme choice lost on resize");
      await noHorizontalOverflow(page, "mobile to tablet resize");
      await noBrowserErrors(errors, "mobile navigation");
    } finally { await context.close(); }
  });

  await scenario("public page alignment, active links, and catalog empty states", async () => {
    const { context, page, errors } = await openPage({ width: 1440 });
    try {
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      await nav.getByRole("link", { name: "Sign in", exact: true }).waitFor();
      await page.route(/\/public\/(?:practice-lists|learning-outlines|study-guides)(?:\?|$)/, route =>
        route.fulfill({ json: { items: [], topics: [], next: null } }));
      for (const path of ["/", "/practice-lists", "/learning", "/learning-outlines", "/starter-lists"]) {
        await page.goto(baseURL + path);
        const brand = await nav.getByRole("link", { name: "practice.", exact: true }).boundingBox();
        const heading = await page.getByRole("heading", { level: 1 }).boundingBox();
        check(brand && heading && Math.abs(brand.x - heading.x) <= 1, path + " heading and brand do not align");
      }
      assert.equal(await nav.getByRole("link", { name: "Problems", exact: true }).getAttribute("aria-current"), "location");
      await nav.getByRole("link", { name: "Problems", exact: true }).click();
      await page.getByRole("link", { name: "Browse Starter Lists" }).waitFor();
      assert.equal(await nav.getByRole("link", { name: "Problems", exact: true }).getAttribute("aria-current"), "page");
      check(await nav.getByRole("link", { name: "Problems", exact: true }).evaluate(link =>
        getComputedStyle(link).textDecorationLine.includes("underline")), "desktop active link has no underline");
      await page.getByLabel("Topic", { exact: true }).fill("graphs");
      await page.getByRole("button", { name: "Filter", exact: true }).click();
      await page.getByText("No results match these filters.").waitFor();
      await page.getByRole("link", { name: "Clear all filters" }).click();
      await page.getByText("No practice lists have been shared yet.").waitFor();
      await page.setViewportSize({ width: 320, height: 700 });
      await nav.getByRole("button", { name: "Open navigation menu" }).click();
      await nav.getByRole("link", { name: "Learning", exact: true }).click();
      await page.getByRole("heading", { name: "Learning", exact: true }).waitFor();
      await nav.getByRole("button", { name: "Open navigation menu" }).click();
      assert.equal(await nav.getByRole("link", { name: "Learning", exact: true }).getAttribute("aria-current"), "page");
      await noHorizontalOverflow(page, "mobile public catalog");
      await noBrowserErrors(errors, "public navigation");
    } finally { await context.close(); }
  });

  await scenario("authenticated navigation and CTAs", async () => {
    const { context, page, errors } = await openPage({ session: "authenticated", width: 390 });
    try {
      await page.getByRole("link", { name: "Workspace", exact: true }).waitFor();
      check(await page.getByRole("link", { name: "Open workspace" }).count() === 2,
        "hero and final authenticated CTAs not both present");
      check(await page.getByRole("link", { name: "Sign in", exact: true }).count() === 0, "signed-in visitor sees Sign in");
      check(await page.getByRole("link", { name: "Register", exact: true }).count() === 0, "signed-in visitor sees Register");
      const guestNav = page.getByRole("navigation", { name: "Main navigation" });
      await guestNav.getByRole("button", { name: "Open navigation menu" }).click();
      check(await guestNav.getByRole("link", { name: "Sign in", exact: true }).count() === 0, "authenticated mobile menu exposes Sign in");
      check(await guestNav.getByRole("button", { name: /^Appearance:/ }).count() === 1, "authenticated mobile appearance missing");
      await page.keyboard.press("Escape");
      await noHorizontalOverflow(page, "authenticated mobile");
      await noBrowserErrors(errors, "authenticated");
      await page.screenshot({ path: captures + "/authenticated-mobile.png", fullPage: true });
      await page.goto(baseURL + "/u/layout-test");
      await guestNav.getByRole("link", { name: "Workspace", exact: true }).waitFor();
      check(await guestNav.getByRole("link", { name: "Sign in", exact: true }).count() === 0, "public profile shows guest auth after sign-in");
    } finally { await context.close(); }
  });

  await scenario("authenticated workspace navigation has stable route feedback", async () => {
    const { context, page, errors } = await openPage({ session: "authenticated", width: 390 });
    try {
      const target = page.getByRole("link", { name: "Workspace", exact: true });
      await target.waitFor();
      await target.click();
      await page.waitForURL((url) => url.pathname === "/app" || url.pathname === "/app/");
      check(await page.getByRole("main").count() > 0, "workspace navigation left no main landmark");
      await page.getByRole("status", { name: "Loading page" }).waitFor({ state: "detached" });
      await noBrowserErrors(errors, "workspace route");
    } finally { await context.close(); }
  });

  await scenario("session unavailable shows a single retry control", async () => {
    const { context, page } = await openPage({ session: "unavailable" });
    try {
      await page.getByRole("button", { name: "Retry session" }).waitFor();
      check(await page.getByRole("button", { name: "Retry session" }).count() === 1,
        "session recovery shown more than once");
      check(await page.getByRole("link", { name: "Register", exact: true }).count() === 0,
        "unable-to-verify state wrongly treated as signed out");
    } finally { await context.close(); }
  });

  await scenario("theme selection, persistence, and system preference", async () => {
    const { context, page, errors } = await openPage();
    try {
      const toggle = page.getByRole("button", { name: /^Appearance:/ });
      await toggle.click(); // System -> Light
      await toggle.click(); // Light -> Dark
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await page.reload({ waitUntil: "domcontentloaded" });
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      check(await page.getByRole("button", { name: "Appearance: Dark. Switch to System." }).count() === 1, "dark preference not restored");
      await toggle.click(); // Dark -> System
      await page.emulateMedia({ colorScheme: "dark" });
      await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
      await page.emulateMedia({ colorScheme: "light" });
      await page.waitForFunction(() => document.documentElement.dataset.theme === "light");
      await noBrowserErrors(errors, "theme");
    } finally { await context.close(); }
  });

  await scenario("keyboard, skip link, and sticky-header anchor", async () => {
    const { context, page, errors } = await openPage({ width: 390 });
    try {
      await page.keyboard.press("Tab");
      check(await page.evaluate(() => document.activeElement?.textContent?.trim() === "Skip to content"),
        "skip link is not the first keyboard focus target");
      await page.getByRole("link", { name: "Privacy & sharing" }).click();
      check(new URL(page.url()).hash === "#landing-privacy-heading", "privacy anchor did not navigate");
      const heading = page.locator("#landing-privacy-heading");
      await heading.scrollIntoViewIfNeeded();
      const rect = await heading.boundingBox();
      check(rect && rect.y >= -1, "privacy anchor heading clipped outside viewport");
      await noBrowserErrors(errors, "navigation");
    } finally { await context.close(); }
  });

  await scenario("catalog expansion, collapse, and failed API retry", async () => {
    const { context, page, errors } = await openPage({ width: 390 });
    try {
      let attempts = 0;
      const catalog = {
        items: [
          { slug: "atcoder", name: "AtCoder", baseUrl: "https://atcoder.jp", urlHosts: ["atcoder.jp"] },
          { slug: "spoj", name: "SPOJ", baseUrl: "https://www.spoj.com", urlHosts: ["spoj.com"] },
          { slug: "codeforces", name: "Codeforces", baseUrl: "https://codeforces.com", urlHosts: ["codeforces.com"] },
          { slug: "leetcode", name: "LeetCode", baseUrl: "https://leetcode.com", urlHosts: ["leetcode.com"] },
          { slug: "cses", name: "CSES", baseUrl: "https://cses.fi", urlHosts: ["cses.fi"] },
        ],
      };
      await page.route("**/platforms", async (route) => {
        attempts += 1;
        if (attempts === 1) {
          await route.fulfill({ status: 503, contentType: "application/json", body: '{"message":"Offline"}' });
        } else {
          await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(catalog) });
        }
      });
      check(attempts === 0, "full catalog fetched before click");
      await page.getByRole("button", { name: "Show all platforms" }).click();
      await page.getByRole("button", { name: "Retry", exact: true }).waitFor();
      check(await page.getByRole("link", { name: /AtCoder.*opens in a new tab/ }).count() === 1,
        "featured platforms disappear during failure");
      await page.getByRole("button", { name: "Retry", exact: true }).click();
      await page.getByRole("link", { name: /SPOJ.*opens in a new tab/ }).waitFor();
      await noHorizontalOverflow(page, "expanded catalog");
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({ path: captures + "/expanded-catalog.png", fullPage: true });
      await page.getByRole("button", { name: "Show featured platforms" }).click();
      await page.getByRole("link", { name: /SPOJ.*opens in a new tab/ }).waitFor({ state: "detached" });
      await page.getByRole("button", { name: "Show all platforms" }).click();
      await page.getByRole("link", { name: /SPOJ.*opens in a new tab/ }).waitFor();
      check(attempts === 2, "cached catalog unexpectedly refetched");
      await noBrowserErrors(errors, "catalog");
    } finally { await context.close(); }
  });
} finally {
  await browser.close();
}

console.log("Browser acceptance: " + passed + " passed; " + failures.length + " failed");
if (failures.length > 0) {
  for (const failure of failures) console.error(failure.name + "\n" + failure.message);
  process.exitCode = 1;
}
