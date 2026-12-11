#!/usr/bin/env node
/**
 * Real Chromium browser acceptance for the private learning experience.
 * Run ONLY with a disposable PostgreSQL _test database, built frontend and
 * backend, and an isolated Playwright installation supplied by CI.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { captureAuthenticatedBaseline } from "./capture-authenticated-visual-baseline.mjs";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const back = resolve(root, "backend");
const database = process.env.TEST_DATABASE_URL ?? "";
const output = resolve(process.env.BROWSER_ACCEPTANCE_OUTPUT ?? resolve(root, "browser-acceptance-artifacts"));
const base = "http://localhost:3001";
const apiBase = (process.env.VITE_API_BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const outboxFile = resolve(root, ".browser-test-verification-outbox.jsonl");
process.env.TEST_EMAIL_OUTBOX_FILE = outboxFile;
rmSync(outboxFile, { force: true });
if (!new URL(database).pathname.endsWith("_test"))
  throw new Error("Refusing browser acceptance outside a disposable _test database");
if (!existsSync(resolve(root, "dist/server/node.js")) || !existsSync(resolve(back, "dist/main.js")))
  throw new Error("Build frontend and backend before running browser acceptance");
if (!process.env.PLAYWRIGHT_MODULE)
  throw new Error("PLAYWRIGHT_MODULE must point to the isolated Playwright index.mjs");

mkdirSync(output, { recursive: true });
const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE).href);
const servers = [];
let browser;
let context;
let activePage;
let stage = "bootstrap";
const report = [];
const password = "Learning Browser Test 2026!";
const ownerEmail = `browser-owner-${randomUUID()}@example.test`;
const strangerEmail = `browser-stranger-${randomUUID()}@example.test`;

function launch(name, cwd, entry, port) {
  const child = spawn(process.execPath, [entry], {
    cwd,
    env: { ...process.env, NODE_ENV: "test", DATABASE_URL: database,
      PORT: String(port), HOST: "127.0.0.1", VITE_API_BASE_URL: apiBase },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let tail = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", data => { tail = (tail + String(data)).slice(-5500); });
  servers.push({ name, child, tail: () => tail });
}
async function ready(url, codes) {
  for (let i = 0; i < 85; i++) {
    const dead = servers.find(x => x.child.exitCode !== null);
    if (dead) throw new Error(`${dead.name} exited: ${dead.tail()}`);
    try {
      const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(1300) });
      if (codes.includes(res.status)) return;
    } catch {}
    await new Promise(r => setTimeout(r, 350));
  }
  throw new Error("Service did not become ready: " + url + "\n" +
    servers.map(x => x.name + ": " + x.tail()).join("\n"));
}
async function awaitVerificationEmail(outboxFile, registrationId) {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const lines = (await readFile(outboxFile, "utf8")).trim().split("\n");
      const mail = lines.map(line => JSON.parse(line))
        .find(row => row.registrationId === registrationId && row.purpose === "registration");
      if (mail) return mail.token;
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    await new Promise(done => setTimeout(done, 100));
  }
  throw new Error("Missing mock verification email in disposable test environment");
}

async function register(email, activate = true) {
  const res = await fetch(apiBase + "/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Origin": base, "X-Requested-With": "practice" },
    body: JSON.stringify({ name: "Browser Acceptance", email, password }),
  });
  const registrationBody = await res.text();
  assert.equal(res.status, 202, "test account registration: " + registrationBody);
  const { registrationId } = JSON.parse(registrationBody);
  const token = await awaitVerificationEmail(outboxFile, registrationId);
  const cookie = res.headers.getSetCookie().find(value =>
    value.startsWith("practice_pending_registration="))?.split(";")[0];
  assert.ok(cookie, "registration initiation cookie required");
  if (!activate) return { registrationId, token, cookie, email };
  const confirmed = await fetch(apiBase + "/auth/verify-email", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: base,
      "X-Requested-With": "practice", Cookie: cookie },
    body: JSON.stringify({ registrationId, token }),
  });
  assert.equal(confirmed.status, 204, "test verification must activate registration");
}
async function login(page, email) {
  await page.goto(base + "/login");
  await page.locator("#login-email").fill(email);
  await page.locator("#login-password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(url => url.pathname.startsWith("/app"), { timeout: 12000 });
}
async function check(name, fn, fatal = false) {
  stage = name;
  try {
    await fn();
    report.push({ name, result: "passed" });
    console.log("PASS " + name);
  } catch (error) {
    report.push({ name, result: "failed", error: String(error?.message ?? error) });
    console.error("FAIL scenario " + name + ": " + error);
    if (activePage) {
      console.error("Browser URL: " + activePage.url());
      try {
        console.error("Browser body excerpt: " + (await activePage.locator("body").innerText()).slice(0, 1200));
        await activePage.screenshot({
          path: resolve(output, "failure-" + report.length + ".png"), fullPage: true,
        });
      } catch {}
    }
    if (fatal) throw error;
  }
}
async function jsonApi(page, path) {
  const res = await page.context().request.get(apiBase + path,
    { headers: { Origin: base } });
  assert.equal(res.status(), 200, path + " HTTP " + res.status());
  return res.json();
}
async function eventually(fn, message, timeout = 15000) {
  const deadline = Date.now() + timeout;
  let last;
  while (Date.now() < deadline) {
    try { const result = await fn(); if (result) return result; }
    catch (error) { last = error; }
    await new Promise(r => setTimeout(r, 320));
  }
  throw new Error(message + (last ? ": " + last.message : ""));
}
async function noOverflow(page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth,
  }));
  assert.ok(scrollWidth <= innerWidth + 3, `Horizontal overflow: ${scrollWidth}px in ${innerWidth}px viewport`);
}
async function run() {
  launch("backend", back, "dist/main.js", 3000);
  await ready("http://127.0.0.1:3000/auth/session", [401, 403]);
  launch("frontend", root, "dist/server/node.js", 3001);
  await ready(base + "/login", [200]);
  await register(ownerEmail);
  await register(strangerEmail);

  const executablePath = process.env.CHROME_EXECUTABLE_PATH;
  browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : { channel: "chrome" }),
  });
  context = await browser.newContext({ viewport: { width: 1440, height: 900 },
    acceptDownloads: true, reducedMotion: "reduce" });
  await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
  activePage = await context.newPage();
  const page = activePage;
  page.setDefaultTimeout(10000);
  const pageErrors = [];
  const browserConsoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.stack ?? error.message));
  page.on("console", message => {
    if (message.type() === "error")
      browserConsoleErrors.push(message.text().slice(0, 1500));
  });
  await check("registration scrolls after validation in short viewports", async () => {
    for (const viewport of [{ width: 768, height: 600 }, { width: 1280, height: 540 }]) {
      await page.setViewportSize(viewport);
      await page.goto(base + "/register");
      await page.getByRole("button", { name: "Create account", exact: true }).click();
      await page.locator("form [aria-invalid=true]").first().waitFor();
      const footer = page.getByRole("link", { name: "Continue with Google" });
      await footer.focus();
      await page.keyboard.press("End");
      assert.ok(await footer.evaluate(link => {
        const rect = link.getBoundingClientRect();
        return rect.top >= 0 && rect.bottom <= innerHeight && scrollY > 0;
      }), `Registration footer must be reachable at ${viewport.width}×${viewport.height}`);
      await noOverflow(page);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check("public catalogs wrap long content on phones", async () => {
    const title = "T".repeat(160);
    for (const slug of ["practice-lists", "learning", "learning-outlines"]) {
      const endpoint = apiBase + "/public/" + (slug === "learning" ? "study-guides" : slug);
      const item = {
        id: randomUUID(), title, topicKey: "t".repeat(95),
        author: { name: "A".repeat(95), handle: "catalog-author" },
        publishedAt: new Date().toISOString(),
        description: "D".repeat(250), problemCount: 1, lessonCount: 1, platforms: ["leetcode"],
        goal: "G".repeat(250), milestonePreview: ["M".repeat(160)],
      };
      await page.route(endpoint, route => route.fulfill({
        headers: { "access-control-allow-origin": base },
        json: { items: [item], next: null, topics: [item.topicKey] },
      }));
      try {
        for (const width of [320, 375]) {
          await page.setViewportSize({ width, height: 700 });
          await page.goto(base + "/" + slug);
          await page.getByRole("heading", { name: title, exact: true }).waitFor();
          await noOverflow(page);
        }
      } finally {
        await page.unroute(endpoint);
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check("anonymous learning route redirects to login in the browser", async () => {
    const learningPath = "/app/learning";
    await page.goto(base + learningPath);
    await page.waitForURL(url => url.pathname === "/login" &&
      url.searchParams.get("next") === learningPath);
    await page.getByRole("button", { name: "Sign in" }).waitFor();
  }, true);
  await check("sign-in shows inline validation and preserves credential errors", async () => {
    const submit = page.getByRole("button", { name: "Sign in", exact: true });
    await submit.click();
    await page.getByText("Invalid email", { exact: true }).waitFor();
    await page.getByText("Password is required.", { exact: true }).waitFor();
    assert.equal(await page.getByText("Please fix the highlighted fields.", { exact: true }).count(), 0);

    await page.locator("#login-email").fill(ownerEmail);
    await page.locator("#login-password").fill("Incorrect password");
    await submit.click();
    await page.getByText("Invalid email or password.", { exact: true }).waitFor();
  }, true);

  await check("new registration verifies automatically without signing in", async () => {
    const pending = await register(`browser-proof-${randomUUID()}@example.test`, false);
    const [, cookieValue] = pending.cookie.split("=");
    assert.ok(cookieValue);
    await context.addCookies([{
      name: "practice_pending_registration", value: cookieValue,
      url: apiBase, httpOnly: true, sameSite: "Lax",
    }]);
    const verifyUrl = base + "/verify-email?registrationId=" + pending.registrationId;
    await page.goto(verifyUrl);
    await page.getByRole("heading", { name: "Check your inbox" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Confirm email" }).count(), 0);

    const trySignIn = () => fetch(apiBase + "/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: base, "X-Requested-With": "practice" },
      body: JSON.stringify({ email: pending.email, password }),
    });
    assert.equal((await trySignIn()).status, 401);
    await page.goto(verifyUrl + "#token=" + pending.token + "&purpose=registration");
    await page.getByRole("heading", { name: "Email verified" }).waitFor();
    assert.equal(new URL(page.url()).hash, "");
    const session = await context.request.get(apiBase + "/auth/session", { headers: { Origin: base } });
    assert.equal(session.status(), 401, "verify-email must not create a login session");
    await page.reload();
    await page.getByRole("link", { name: "Continue to sign in" }).waitFor();
    assert.equal((await trySignIn()).status, 200);
  }, true);

  await check("existing accounts still require manual confirmation", async () => {
    const verifyPath = "/auth/verify-existing-email";
    let requests = 0;
    function observe(request) {
      if (request.method() === "POST" && new URL(request.url()).pathname === verifyPath) requests++;
    }
    page.on("request", observe);
    try {
      const url = base + "/verify-email?registrationId=" + randomUUID() +
        "#token=" + "A".repeat(43) + "&purpose=legacy";
      await page.goto(url);
      const confirm = page.getByRole("button", { name: "Confirm email" });
      await confirm.waitFor();
      assert.equal(requests, 0);
      const verification = page.waitForResponse(response => response.request().method() === "POST" &&
        new URL(response.url()).pathname === verifyPath);
      await confirm.click();
      assert.equal((await verification).status(), 401, "legacy verification requires a session");
      assert.equal(requests, 1);
    } finally {
      page.off("request", observe);
    }
  }, true);

  let guideId;
  let nodeId;

  await check("browser login and private guide creation", async () => {
    await login(page, ownerEmail);
    await page.goto(base + "/app/learning/new");
    await page.locator("#guide-title").fill("Browser acceptance Rust foundations");
    await page.getByRole("button", { name: "Create guide" }).click();
    await page.waitForURL(/\/app\/learning\/[0-9a-f-]{36}\/?$/);
    guideId = new URL(page.url()).pathname.split("/").at(-1);
    assert.match(guideId, /^[0-9a-f-]{36}$/);
    await page.getByLabel("Root step title").fill("Borrowing and ownership");
    await page.getByRole("button", { name: "Add step" }).click();
    const tree = await eventually(async () => {
      const value = await jsonApi(page, "/learning/guides/" + guideId + "/tree");
      return value.nodes.length === 1 ? value : null;
    }, "root step never appeared");
    nodeId = tree.nodes[0].id;
  }, true);

  await check("curriculum title discard and confirmed navigation", async () => {
    await page.goto(base + `/app/learning/${guideId}/structure?step=${nodeId}`);
    const title = page.getByLabel("Step title");
    await title.waitFor();
    await page.getByRole("button", { name: "Add child" }).click();
    // The selected parent remains active; edit it before switching to the child.
    await title.fill("Uncommitted curriculum title");
    const tree = await jsonApi(page, "/learning/guides/" + guideId + "/tree");
    const child = tree.nodes.find(x => x.parentId === nodeId);
    assert.ok(child, "child step not created");
    const decision = [];
    page.once("dialog", async dialog => { decision.push(dialog.message()); await dialog.dismiss(); });
    await page.getByRole("button", { name: /New step/ }).click();
    assert.equal(decision.length, 1, "switching with an unsaved title must confirm");
    assert.equal(await title.inputValue(), "Uncommitted curriculum title");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: /New step/ }).click();
    await eventually(async () => await title.inputValue() === "New step",
      "confirmed navigation did not switch title");
  });

  await check("lesson authoring autosaves and survives browser reload", async () => {
    await page.goto(base + `/app/learning/${guideId}/edit/${nodeId}`);
    await page.locator("summary").filter({ hasText: "Add block" }).click();
    await page.getByRole("button", { name: "+ text", exact: true }).click();
    await page.getByRole("textbox", { name: "Reading text", exact: true }).fill("Borrowing is checked at compile time.");
    await eventually(async () => {
      const row = await jsonApi(page, `/learning/guides/${guideId}/nodes/${nodeId}/content`);
      return row.blocks.some(b => b.type === "text" && b.payload.body === "Borrowing is checked at compile time.");
    }, "autosaved content missing from PostgreSQL", 20000);
    await page.reload();
    await eventually(async () => await page.getByRole("textbox", { name: "Reading text", exact: true }).inputValue()
      === "Borrowing is checked at compile time.", "lesson editor did not restore persisted content");
  });

  await check("coding problem reference saves through the lesson editor", async () => {
    await page.goto(base + `/app/learning/${guideId}/edit/${nodeId}`);
    await page.locator("summary").filter({ hasText: "Add block" }).click();
    await page.getByRole("button", { name: "+ problem", exact: true }).click();
    await page.getByLabel("Problem URL", { exact: true })
      .fill("https://codeforces.com/problemset/problem/4/A");
    await eventually(async () => {
      const row = await jsonApi(page, `/learning/guides/${guideId}/nodes/${nodeId}/content`);
      return row.blocks.some(block => block.type === "problem" &&
        block.payload.url.includes("codeforces.com"));
    }, "problem reference was not persisted", 20000);
  });

  await check("study view renders saved content and supports navigation", async () => {
    await page.goto(base + `/app/learning/${guideId}/study/${nodeId}`);
    await page.getByRole("heading", { name: "Borrowing and ownership" }).waitFor();
    await page.getByText("Borrowing is checked at compile time.").waitFor();
    await page.getByRole("link", { name: "Manage curriculum" }).waitFor();
  });

  // Phase 0 only: capture a real signed-in test session after the guide exists
  // and reading content was saved. No changes to normal acceptance runs.
  if (process.env.VISUAL_BASELINE_OUTPUT) {
    await check("Phase 0 authenticated screenshot baseline", async () => {
      await captureAuthenticatedBaseline({
        browser,
        storageState: await context.storageState(),
        base,
        guideId,
        nodeId,
        output: process.env.VISUAL_BASELINE_OUTPUT,
      });
    }, true);
  }

  await check("study step links preserve mounted curriculum and skip redundant guide reads", async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(base + `/app/learning/${guideId}/study/${nodeId}`);
    await page.getByRole("heading", { name: "Borrowing and ownership", exact: true }).waitFor();
    const guideTree = await jsonApi(page, `/learning/guides/${guideId}/tree`);
    const nextNode = guideTree.nodes.find(item => item.parentId === nodeId);
    assert.ok(nextNode, "test fixture is missing its child step");

    await page.locator(".study-curriculum-scroll").evaluate(el => {
      el.dataset.phaseEPersist = "study-outline";
    });
    const before = { guide: 0, tree: 0, content: 0 };
    const onRequest = request => {
      if (request.method() !== "GET") return;
      const pathname = new URL(request.url()).pathname;
      if (pathname === `/learning/guides/${guideId}`) before.guide++;
      if (pathname === `/learning/guides/${guideId}/tree`) before.tree++;
      if (pathname === `/learning/guides/${guideId}/nodes/${nextNode.id}/content`) before.content++;
    };
    page.on("request", onRequest);
    try {
      await page.locator(".study-curriculum").getByRole("link", { name: /New step/ }).first().click();
      await page.waitForURL(url => url.pathname.endsWith(`/study/${nextNode.id}`));
      await page.getByRole("heading", { name: "New step", exact: true }).waitFor();
      assert.equal(await page.locator(".study-curriculum-scroll").getAttribute("data-phase-e-persist"), "study-outline",
        "curriculum DOM remounted when selecting another step");
      assert.equal(before.guide, 0, "guide metadata refetched on same-guide navigation");
      assert.equal(before.tree, 0, "guide tree refetched on same-guide navigation");
      assert.equal(before.content, 1, "selected step content was not requested exactly once");
    } finally { page.off("request", onRequest); }
  });

  await check("editor step links preserve outline while resetting only selected content", async () => {
    await page.goto(base + `/app/learning/${guideId}/edit/${nodeId}`);
    await page.locator(".author-outline-scroll").waitFor();
    const guideTree = await jsonApi(page, `/learning/guides/${guideId}/tree`);
    const nextNode = guideTree.nodes.find(item => item.parentId === nodeId);
    assert.ok(nextNode, "test fixture is missing its child step");
    await page.locator(".author-outline-scroll").evaluate(el => {
      el.dataset.phaseEPersist = "author-outline";
    });
    const counts = { guide: 0, tree: 0, content: 0 };
    const onRequest = request => {
      if (request.method() !== "GET") return;
      const pathname = new URL(request.url()).pathname;
      if (pathname === `/learning/guides/${guideId}`) counts.guide++;
      if (pathname === `/learning/guides/${guideId}/tree`) counts.tree++;
      if (pathname === `/learning/guides/${guideId}/nodes/${nextNode.id}/content`) counts.content++;
    };
    page.on("request", onRequest);
    try {
      await page.locator(".author-outline").getByRole("button", { name: /New step/ }).first().click();
      await page.waitForURL(url => url.pathname.endsWith(`/edit/${nextNode.id}`));
      await page.getByRole("heading", { name: "New step", exact: true }).waitFor();
      assert.equal(await page.locator(".author-outline-scroll").getAttribute("data-phase-e-persist"), "author-outline",
        "editor outline DOM remounted on selected-step navigation");
      assert.equal(counts.guide, 0, "guide metadata refetched on editor node navigation");
      assert.equal(counts.tree, 0, "guide tree refetched on editor node navigation");
      assert.equal(counts.content, 1, "selected editor document was not requested exactly once");
    } finally { page.off("request", onRequest); }
  });

  await check("long study content stays inside reader grid and full-height curriculum", async () => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + `/app/learning/${guideId}/study/${nodeId}`);
      await page.locator(".study-article h1").waitFor();
      await page.evaluate(() => {
        const article = document.querySelector(".study-article");
        const stress = document.createElement("section");
        stress.setAttribute("aria-hidden", "true");
        stress.style.height = "2600px";
        article.append(stress);
      });
      const geometry = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector)?.getBoundingClientRect();
        return {
          article: rect(".study-article"), reader: rect(".study-reader"),
          workspace: rect(".study-workspace"), curriculum: rect(".study-curriculum"),
          outline: rect(".study-curriculum-scroll"),
          main: rect(".workspace-main"),
          columns: getComputedStyle(document.querySelector(".study-workspace")).gridTemplateColumns,
        };
      });
      assert.ok(geometry.article && geometry.reader && geometry.workspace && geometry.main,
        "study layout elements not rendered");
      assert.ok(geometry.article.height > 2500, "study content stress was not applied");
      assert.ok(geometry.reader.bottom >= geometry.article.bottom - 2,
        `study reader background ends before article at ${width}px: ${JSON.stringify(geometry)}`);
      assert.ok(geometry.workspace.bottom >= geometry.reader.bottom - 2,
        `study grid ends before reader at ${width}px: ${JSON.stringify(geometry)}`);
      if (width >= 1024) {
        assert.ok(geometry.curriculum.bottom >= geometry.reader.bottom - 2,
          "curriculum background does not fill the long reader row");
        assert.ok(geometry.outline.height <= 900, "sticky curriculum exceeds viewport");
      }
      await noOverflow(page);
      await page.locator(".workspace-main").evaluate(el => { el.scrollTop = el.scrollHeight; });
      const controls = page.getByRole("link", { name: "Manage curriculum" });
      await controls.scrollIntoViewIfNeeded();
      assert.ok(await controls.isVisible(), "end-of-study navigation is inaccessible");
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check("long author content preserves outline and inspector column backgrounds", async () => {
    for (const width of [1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + `/app/learning/${guideId}/edit/${nodeId}`);
      await page.locator(".author-workspace").waitFor();
      await page.getByRole("button", { name: "Step settings" }).click();
      await page.evaluate(() => {
        const editor = document.querySelector(".author-editor");
        const stress = document.createElement("div");
        stress.setAttribute("aria-hidden", "true");
        stress.style.height = "2600px";
        editor.append(stress);
      });
      const geometry = await page.evaluate(() => {
        const rect = selector => document.querySelector(selector)?.getBoundingClientRect();
        return {
          workspace: rect(".author-workspace"), editor: rect(".author-editor"),
          outline: rect(".author-outline"), inspector: rect(".author-inspector"),
          outlineScroll: rect(".author-outline-scroll"),
          inspectorScroll: rect(".author-inspector-scroll"),
          columns: getComputedStyle(document.querySelector(".author-workspace")).gridTemplateColumns,
        };
      });
      assert.ok(geometry.editor.height > 2500, "author content stress was not applied");
      assert.ok(geometry.workspace.bottom >= geometry.editor.bottom - 2,
        "author workspace ends before the editor");
      assert.ok(geometry.outline.bottom >= geometry.editor.bottom - 2,
        "author outline background does not reach the editor bottom");
      if (width === 1920) {
        assert.ok(geometry.inspector.bottom >= geometry.editor.bottom - 2,
          "three-column inspector background does not reach the editor bottom");
        assert.ok(geometry.inspectorScroll.height <= 900, "sticky inspector exceeds viewport");
      }
      assert.ok(geometry.outlineScroll.height <= 900, "sticky outline exceeds viewport");
      await noOverflow(page);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check("study and edit keep their focused frame during a guide-load failure", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    const treeUrl = apiBase + `/learning/guides/${guideId}/tree`;
    for (const [mode, frame] of [["study", "study-workspace"], ["edit", "author-workspace"]]) {
      await page.route(treeUrl, route => route.fulfill({
        status: 503, json: { message: "Test guide load failure" },
      }), { times: 1 });
      await page.goto(base + `/app/learning/${guideId}/${mode}/${nodeId}`);
      const workspace = page.locator("." + frame);
      await workspace.getByText("Could not open this step", { exact: true }).waitFor();
      await workspace.getByRole("link", { name: "Guide overview" }).waitFor();
      await workspace.getByRole("button", { name: "Try again" }).click();
      await workspace.getByRole("heading", { level: 1 }).waitFor();
      const toggle = workspace.getByRole("button", { name: "Curriculum", exact: true });
      await toggle.click();
      await workspace.getByRole("complementary", { name: "Curriculum" }).waitFor();
      await toggle.click();
      await workspace.getByRole("complementary", { name: "Curriculum" }).waitFor({ state: "hidden" });
      await noOverflow(page);
    }
  });

  await check("guide pages align their headings and return links", async () => {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      let edge;
      for (const [path, title] of [
        ["/app/learning/new", "Create a study guide"],
        ["/app/learning/import", "Bring your curriculum into Practice"],
        [`/app/learning/${guideId}`, "Browser acceptance Rust foundations"],
        [`/app/learning/${guideId}/structure`, "Browser acceptance Rust foundations"],
        [`/app/learning/${guideId}/assessments`, "Assessments"],
      ]) {
        await page.goto(base + path);
        const heading = page.getByRole("heading", { level: 1, name: title, exact: true });
        await heading.waitFor();
        const box = await heading.boundingBox();
        assert.ok(box, path + " has no heading");
        edge ??= box.x;
        assert.ok(Math.abs(box.x - edge) <= 1, path + " shifted the heading");
        await page.getByRole("link", { name: /^(All guides|Guide overview)$/ }).waitFor();
        await noOverflow(page);
      }
    }
  });

  await check("author and complete an assessment with a mobile question navigator", async () => {
    await page.setViewportSize({ width: 390, height: 740 });
    await page.goto(base + `/app/learning/${guideId}/assessments`);
    await page.getByLabel("Assessment title").fill("Rust basics");
    await page.getByRole("button", { name: "Create assessment" }).click();
    await page.waitForURL(/\/assessments\/[0-9a-f-]{36}\/author$/);
    const questionCount = 8;
    for (let index = 1; index <= questionCount; index++) {
      await page.locator("summary").filter({ hasText: "Add question" }).click();
      await page.getByRole("button", { name: "+ True / false", exact: true }).click();
      await page.getByLabel("Question prompt").fill(`Rust question ${index}`);
    }
    const authorNav = page.getByRole("complementary", { name: "Draft questions" });
    assert.equal(await authorNav.isVisible(), false, "draft question list starts collapsed");
    const authorToggle = page.getByRole("button", { name: "Questions (8)", exact: true });
    await authorToggle.click();
    assert.ok(await authorNav.evaluate(panel => panel.scrollHeight > panel.clientHeight), "long draft list should scroll inside its panel");
    await authorNav.getByRole("button", { name: /1\. true false/ }).click();
    assert.equal(await authorToggle.getAttribute("aria-expanded"), "false");
    await page.getByRole("heading", { name: "Question 1", exact: true }).waitFor();
    await noOverflow(page);
    await page.getByRole("button", { name: "Save draft questions" }).click();
    await eventually(async () => await page.getByRole("button", { name: "Publish assessment" }).isEnabled(),
      "assessment draft never saved");
    page.once("dialog", dialog => dialog.accept());
    await page.getByRole("button", { name: "Publish assessment" }).click();
    await page.getByRole("link", { name: "Open learner view" }).click();

    const learnerNav = page.getByRole("complementary", { name: "Question navigator" });
    const learnerToggle = page.getByRole("button", { name: /^Questions ·/ });
    await learnerToggle.waitFor();
    assert.equal(await learnerNav.isVisible(), false, "learner question list starts collapsed");
    await learnerToggle.click();
    await learnerNav.getByRole("button", { name: /^Question 8,/ }).click();
    await page.getByRole("heading", { name: "Rust question 8", exact: true }).waitFor();
    assert.equal(await learnerToggle.getAttribute("aria-expanded"), "false");
    await learnerToggle.click();
    await learnerNav.getByRole("button", { name: /^Question 1,/ }).click();

    for (let index = 1; index <= questionCount; index++) {
      await page.getByRole("heading", { name: `Rust question ${index}`, exact: true }).waitFor();
      await page.getByRole("radio", { name: "True", exact: true }).check();
      if (index < questionCount) await page.getByRole("button", { name: /Save & next/ }).click();
    }
    await page.getByRole("button", { name: "Review submission" }).click();
    await page.getByRole("dialog", { name: "Submit assessment?" })
      .getByRole("button", { name: "Submit assessment" }).click();
    await page.getByRole("heading", { name: "Assessment results" }).waitFor();
    await page.getByText("Passed", { exact: true }).waitFor();
    await noOverflow(page);
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check("a public outline has separate view and edit pages", async () => {
    const outlinePath = `/app/learning/${guideId}/public-outline`;
    const title = "Public outline browser fixture " + randomUUID().slice(0, 8);
    const topic = page.getByRole("textbox", { name: "Topic (required)", exact: true });
    const goal = page.getByRole("textbox", { name: "Learning goal (required)", exact: true });
    await page.setViewportSize({ width: 390, height: 820 });
    await page.goto(base + `/app/learning/${guideId}`);
    await page.getByRole("link", { name: "Manage publication" }).click();
    await page.getByRole("link", { name: "Manage legacy outline" }).click();
    await page.waitForURL(base + outlinePath);
    await page.getByText("No public outline yet").waitFor();
    await page.getByRole("link", { name: "Create outline" }).click();
    await page.waitForURL(base + outlinePath + "/edit");
    await page.getByRole("textbox", { name: "Public title (required)", exact: true }).fill(title);
    await page.getByRole("button", { name: "Review outline" }).click();
    await page.getByText("Choose at least one guide step.", { exact: true }).waitFor();
    assert.equal(await topic.getAttribute("aria-invalid"), "true");
    await topic.fill("Rust");
    await goal.fill("Learn to build a small embedded project.");
    await page.getByRole("group", { name: "Milestones (required)" }).getByRole("button", { name: /^Add / }).first().click();
    await page.getByRole("button", { name: "Review outline" }).click();
    await page.getByRole("heading", { name: "Public preview" }).waitFor();
    await page.getByRole("button", { name: "Publish outline", exact: true }).click();
    await page.waitForURL(base + outlinePath);
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
    const publicPage = await page.getByRole("link", { name: "Open public page" }).getAttribute("href");
    assert.ok(publicPage && publicPage.startsWith("/learning-outlines/"));
    await page.getByRole("link", { name: "Edit outline" }).click();
    await goal.fill("Updated goal for the public catalog.");
    await page.getByRole("button", { name: "Review outline" }).click();
    await page.getByRole("button", { name: "Update published outline" }).click();
    await page.waitForURL(base + outlinePath);
    await page.getByText("Updated goal for the public catalog.", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Unpublish outline", exact: true }).click();
    await page.getByRole("button", { name: "Confirm unpublish" }).click();
    await page.getByText("Unpublished", { exact: true }).waitFor();
    const response = await context.request.get(apiBase + "/public" + publicPage);
    assert.equal(response.status(), 404);
    await noOverflow(page);
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  await check("guests can read and signed-in learners can resume a published guide on mobile", async () => {
    const title = "Full guide browser fixture";
    await page.setViewportSize({ width: 390, height: 820 });
    try {
      await page.goto(base + `/app/learning/${guideId}/publication`);
      await page.getByRole("textbox", { name: "Title (required)", exact: true }).fill(title);
      await page.getByRole("textbox", { name: "Topic (required)", exact: true }).fill("Rust");
      await page.getByRole("button", { name: "Preview full guide", exact: true }).click();
      await page.getByRole("navigation", { name: "Preview curriculum" }).waitFor();
      await noOverflow(page);
      const publishedResponse = page.waitForResponse((response) =>
        response.request().method() === "PUT" && response.url().endsWith(`/learning/guides/${guideId}/publication`));
      await page.getByRole("button", { name: "Publish full guide", exact: true }).click();
      const published = await publishedResponse;
      assert.equal(published.status(), 200);
      const { id } = await published.json();
      await page.getByRole("button", { name: "View published edition" }).click();
      await page.getByRole("heading", { name: title, exact: true }).waitFor();
      const publicPath = await page.getByRole("link", { name: "Open public guide" }).getAttribute("href");
      assert.equal(publicPath, `/learning/${id}`);
      const guest = await browser.newContext({ viewport: { width: 390, height: 820 } });
      try {
        const reader = await guest.newPage();
        const reads = [];
        reader.on("request", (request) => {
          const url = new URL(request.url());
          if (url.origin === new URL(apiBase).origin && url.pathname.startsWith("/public/study-guides")) {
            reads.push(url.pathname);
          }
        });
        await reader.goto(base + "/learning");
        const card = reader.getByRole("link", { name: title, exact: true });
        await card.waitFor();
        const author = card.locator("xpath=ancestor::li").getByRole("link", { name: /Browser Acceptance.*@/ });
        await author.waitFor();
        await reader.getByLabel("Topic", { exact: true }).fill("rust");
        await reader.getByRole("button", { name: "Filter", exact: true }).click();
        await reader.waitForURL(/learning\?topic=rust$/);
        await card.click();
        await reader.getByRole("heading", { name: title, exact: true }).waitFor();
        assert.equal(reads.filter((path) => path.includes("/lessons/")).length, 0);
        await reader.getByRole("link", { name: "Start reading" }).click();
        await reader.getByRole("heading", { name: "Borrowing and ownership", exact: true }).waitFor();
        await reader.getByText("Borrowing is checked at compile time.", { exact: true }).waitFor();
        assert.equal(await reader.getByRole("link", { name: "Add to library" }).count(), 0);
        const deepLink = reader.url();
        const signIn = await reader.getByRole("link", { name: "Sign in to save guide" }).getAttribute("href");
        assert.equal(new URL(signIn, base).searchParams.get("next"), `/learning/${id}?lesson=${nodeId}`);
        assert.equal(new URL(deepLink).searchParams.get("lesson"), nodeId);
        const activeStep = reader.getByRole("link", { name: "Read section: Borrowing and ownership" });
        assert.equal(await activeStep.getAttribute("aria-current"), "step");
        assert.notEqual(await activeStep.evaluate((element) => getComputedStyle(element).backgroundColor), "rgba(0, 0, 0, 0)");
        await reader.getByRole("link", { name: "Next step" }).click();
        await reader.getByRole("heading", { name: "New step", exact: true }).waitFor();
        assert.equal(reads.filter((path) => path === `/public/study-guides/${id}`).length, 1);
        await reader.goto(deepLink);
        await reader.getByText("Borrowing is checked at compile time.", { exact: true }).waitFor();
        await noOverflow(reader);

        await page.goto(base + `${publicPath}?lesson=${nodeId}`);
        await page.getByRole("button", { name: "Save guide", exact: true }).click();
        await page.getByRole("button", { name: "Mark complete" }).click();
        await page.getByText(/1 of .* steps complete/).waitFor();
        await page.getByRole("navigation", { name: "Guide curriculum" }).getByText("Completed", { exact: true }).waitFor();
        await page.getByRole("link", { name: "Next step" }).click();
        await page.getByRole("heading", { name: "New step", exact: true }).waitFor();
        await eventually(async () => {
          const status = await jsonApi(page, `/learning/saved-guides/${id}`);
          return status.resumeLessonId === new URL(page.url()).searchParams.get("lesson");
        }, "opening a saved lesson did not update the resume link");
        const savedPath = await page.getByRole("link", { name: "Saved public guides" }).getAttribute("href");
        const lastLesson = new URL(page.url()).searchParams.get("lesson");
        await page.goto(base + savedPath);
        const resume = page.getByRole("link", { name: "Resume studying" });
        await resume.waitFor();
        assert.equal(new URL(await resume.getAttribute("href"), base).searchParams.get("lesson"), lastLesson);
        await noOverflow(page);

        await page.goto(base + `/app/learning/${guideId}/publication`);
        await page.getByRole("button", { name: "Unpublish", exact: true }).click();
        await page.getByRole("button", { name: "Confirm unpublish", exact: true }).click();
        await page.getByText("The full guide is unpublished.", { exact: true }).waitFor();
        assert.equal((await guest.request.get(apiBase + `/public/study-guides/${id}`)).status(), 404);
        await reader.reload();
        await reader.getByRole("heading", { name: "This study guide is unavailable" }).waitFor();
        await reader.getByRole("link", { name: "Back to Learning" }).click();
        await reader.getByText("No results match these filters.").waitFor();
        await page.goto(base + savedPath);
        await page.getByRole("heading", { name: "Guide unavailable" }).waitFor();
        await page.getByRole("button", { name: "Remove", exact: true }).click();
        await page.getByRole("button", { name: "Confirm removal", exact: true }).click();
        await page.getByText("No saved guides here").waitFor();
      } finally {
        await guest.close();
      }
      await noOverflow(page);
    } finally {
      await page.setViewportSize({ width: 1440, height: 900 });
    }
  });

  await check("portable JSON browser download, preview and import", async () => {
    await page.goto(base + `/app/learning/${guideId}`);
    await page.locator("summary").filter({ hasText: "Export & copy" }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export JSON" }).click();
    const download = await downloadPromise;
    const exported = JSON.parse((await readFile(await download.path())).toString("utf8"));
    assert.ok(Array.isArray(exported.nodes) && exported.nodes.length >= 2);
    await page.goto(base + "/app/learning/import");
    await page.locator('input[type="file"]').setInputFiles({
      name: "browser-guide.json", mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(exported)),
    });
    await page.getByRole("button", { name: /Review import/ }).click();
    await page.getByRole("heading", { name: "Browser acceptance Rust foundations" }).waitFor();
    await page.getByRole("button", { name: "Create guide" }).click();
    await page.waitForURL(url => /\/app\/learning\/[0-9a-f-]{36}\/?$/.test(url.pathname) &&
      !url.pathname.endsWith(guideId));
    const importedId = new URL(page.url()).pathname.split("/").at(-1);
    assert.notEqual(importedId, guideId);
    const importedTree = await jsonApi(page, "/learning/guides/" + importedId + "/tree");
    assert.equal(importedTree.nodes.length, exported.nodes.length);
  });

  await check("50-guide library loads summaries without per-guide API requests", async () => {
    const before = await jsonApi(page, "/learning/guides?status=active&page=1&pageSize=100");
    assert.equal(before.meta.total, 2, "expected original and imported guide test fixtures");
    for (let index = before.meta.total; index < 50; index++) {
      const response = await page.context().request.post(apiBase + "/learning/guides", {
        headers: { Origin: base, "X-Requested-With": "practice" },
        data: {
          title: "Browser summary fixture " + String(index + 1).padStart(2, "0"),
          description: "Disposable performance acceptance fixture",
          operationId: randomUUID(),
        },
      });
      assert.equal(response.status(), 201, "guide fixture creation failed: " + await response.text());
    }
    const requestPaths = [];
    const observe = request => {
      const url = new URL(request.url());
      if (url.origin === new URL(apiBase).origin) requestPaths.push(url.pathname);
    };
    page.on("request", observe);
    try {
      await page.goto(base + "/app/learning?pageSize=50");
      await page.locator(".workspace-guide-grid > li").first().waitFor();
      await page.waitForLoadState("networkidle");
      assert.equal(await page.locator(".workspace-guide-grid > li").count(), 50);
      const listed = requestPaths.filter(path => path === "/learning/guides");
      const enrichment = requestPaths.filter(path =>
        /\/learning\/guides\/[0-9a-f-]{36}\/(tree|enrollment)$/.test(path));
      assert.equal(listed.length, 1, "expected one paginated guide-list request");
      assert.deepEqual(enrichment, [], "per-guide enrollment/tree fetch reintroduced");
      assert.ok(await page.getByText("Borrowing and ownership").count() >= 1,
        "enriched resume step was not rendered");
      console.log("Phase 1 browser 50-guide library API request count: " + requestPaths.length);
    } finally {
      page.off("request", observe);
    }
  });

  await check("dashboard continue learning uses one compact guide list, no per-guide reads", async () => {
    const requests = [];
    const observe = request => {
      const url = new URL(request.url());
      if (url.origin === new URL(apiBase).origin) requests.push(url.pathname);
    };
    page.on("request", observe);
    try {
      await page.goto(base + "/app");
      await page.getByRole("heading", { name: "Continue your work" }).waitFor();
      await page.waitForLoadState("networkidle");
      const guideLists = requests.filter(path => path === "/learning/guides");
      const enrichment = requests.filter(path =>
        /\/learning\/guides\/[0-9a-f-]{36}\/(tree|enrollment)$/.test(path));
      assert.equal(guideLists.length, 1, "dashboard should request one compact guide list");
      assert.deepEqual(enrichment, [], "dashboard must not fetch per-guide trees or enrollments");
      console.log("Phase 2 browser dashboard API request count: " + requests.length);
    } finally {
      page.off("request", observe);
    }
  });

  await check("click-to-cycle appearance is shared across workspace and public navigation", async () => {
    await page.goto(base + `/app/learning/${guideId}`);
    await page.getByRole("heading", { name: "Browser acceptance Rust foundations" }).waitFor();
    await page.evaluate(() => localStorage.setItem("practice.workspace.appearance", "light"));
    await page.reload();
    const appearance = page.getByRole("button", { name: "Appearance: Light. Switch to Dark." });
    await appearance.hover();
    await page.getByText("Appearance: Light", { exact: true }).waitFor({ state: "visible" });
    await appearance.click();
    await eventually(async () => await page.locator("html").getAttribute("data-theme")
      === "dark", "dark mode did not apply");
    await page.reload();
    await page.getByRole("button", { name: "Appearance: Dark. Switch to System." }).waitFor();
    await page.getByRole("button", { name: "Appearance: Dark. Switch to System." }).click();

    await page.goto(base + "/");
    const publicToggle = page.getByRole("button", { name: "Appearance: System. Switch to Light." });
    await publicToggle.click();
    await eventually(async () => await page.locator("html").getAttribute("data-theme")
      === "light", "public toggle did not apply light mode");

    await page.goto(base + `/app/learning/${guideId}`);
    const workspaceToggle = page.getByRole("button", { name: "Appearance: Light. Switch to Dark." });
    await workspaceToggle.focus();
    await workspaceToggle.press("Enter");
    await page.getByRole("button", { name: "Appearance: Dark. Switch to System." }).waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem("practice.workspace.appearance")),
      "dark", "keyboard appearance change was not persisted");
  });

  await check("mobile viewport has usable navigation, guides, and authoring pages", async () => {
    const drawerToggle = page.getByRole("button", { name: "Open navigation menu" });
    const sidebarToggle = page.locator('button[aria-controls="workspace-desktop-sidebar"]');
    await page.setViewportSize({ width: 768, height: 844 });
    await page.goto(base + "/app");
    await sidebarToggle.waitFor();
    assert.equal(await drawerToggle.isVisible(), false, "mobile drawer toggle is hidden on desktop");

    await page.setViewportSize({ width: 390, height: 844 });
    await drawerToggle.waitFor();
    assert.equal(await sidebarToggle.isVisible(), false, "desktop sidebar toggle is hidden on mobile");
    await drawerToggle.click();
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await drawer.waitFor();
    await page.keyboard.press("Escape");
    await drawer.waitFor({ state: "hidden" });
    await page.goto(base + `/app/learning/${guideId}`);
    await page.getByRole("heading", { name: "Browser acceptance Rust foundations" }).waitFor();
    await noOverflow(page);
    await page.goto(base + `/app/learning/${guideId}/edit/${nodeId}`);
    await page.getByRole("button", { name: "Save now" }).waitFor();
    await noOverflow(page);
  });

  await check("mobile topic rows keep management actions inside the workspace", async () => {
    const title = "T".repeat(86) + randomUUID().slice(0, 8);
    const created = await context.request.post(apiBase + "/topics", {
      headers: { Origin: base, "X-Requested-With": "practice" },
      data: { name: title },
    });
    assert.equal(created.status(), 201);
    for (const width of [320, 375]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto(base + "/app/topics");
      const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { name: title, exact: true }) });
      await row.getByRole("button", { name: "Manage practice list" }).waitFor();
      await row.getByLabel("More actions for " + title, { exact: true }).click();
      const rename = row.getByRole("button", { name: "Rename" });
      assert.ok(await rename.evaluate(button => {
        const main = button.closest("main");
        const rect = button.getBoundingClientRect();
        return main.scrollWidth <= main.clientWidth + 1 && rect.left >= 0 && rect.right <= innerWidth;
      }), `Topic actions must fit at ${width}px`);
      await rename.click();
      await page.getByRole("textbox", { name: "Rename topic" }).waitFor();
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await noOverflow(page);
    }
  });

  await check("workspace headings and problem forms share a content edge", async () => {
    for (const width of [375, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      let edge;
      for (const [path, title] of [
        ["/app", "Your practice"],
        ["/app/problems", "Your problem library"],
        ["/app/problems/new", "Add a problem"],
        ["/app/topics", "Your topics"],
        ["/app/profile", "Profile & settings"],
        ["/app/discover", "Discover"],
      ]) {
        await page.goto(base + path);
        const heading = page.getByRole("heading", { level: 1, name: title, exact: true });
        await heading.waitFor();
        const box = await heading.boundingBox();
        assert.ok(box);
        edge ??= box.x;
        assert.ok(Math.abs(box.x - edge) <= 1, `${path} heading shifted at ${width}px`);
        if (path.endsWith("/new")) {
          const form = await page.locator(".workspace-form").boundingBox();
          assert.ok(form && Math.abs(form.x - edge) <= 1, "Add form shifted away from its heading");
        }
        await noOverflow(page);
      }
    }
  });

  await check("problem details resolve from the library and on direct visits", async () => {
    const marker = randomUUID().slice(0, 8);
    const title = "Workspace route " + marker;
    const created = await context.request.post(apiBase + "/problems", {
      headers: { Origin: base, "X-Requested-With": "practice" },
      data: { title, url: "https://leetcode.com/problems/workspace-route-" + marker + "/" },
    });
    assert.equal(created.status(), 201);
    const { id } = await created.json();
    const detailPath = "/app/problems/" + id;

    await page.goto(base + "/app/problems?q=" + marker);
    await page.getByRole("link", { name: title, exact: true }).click();
    await page.waitForURL(base + detailPath);
    await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();

    const response = await page.goto(base + detailPath);
    assert.equal(response?.status(), 200);
    await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
    assert.equal((await page.reload())?.status(), 200);
    await page.getByRole("heading", { level: 1, name: title, exact: true }).waitFor();
    await page.getByLabel("More actions", { exact: true }).click();
    await page.getByRole("link", { name: "Edit", exact: true }).click();
    await page.waitForURL(base + detailPath + "/edit");
    assert.equal((await page.goto(base + detailPath + "/edit"))?.status(), 200);
    await page.getByRole("heading", { level: 1, name: "Edit problem" }).waitFor();
    const editTitle = page.getByRole("textbox", { name: "Title (required)", exact: true });
    await editTitle.fill(title + " updated");
    await page.getByRole("button", { name: "Save changes" }).click();
    await page.waitForURL(base + detailPath);
    await page.getByRole("heading", { level: 1, name: title + " updated", exact: true }).waitFor();

    await page.goto(base + "/app/problems/" + randomUUID());
    await page.getByText("Could not load the problem", { exact: true }).waitFor();
    await page.getByRole("link", { name: "Back to library", exact: true }).waitFor();
  });

  await check("second account cannot access another user's guide", async () => {
    const stranger = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const other = await stranger.newPage();
    try {
      await login(other, strangerEmail);
      const denied = await other.context().request.get(apiBase + `/learning/guides/${guideId}`,
        { headers: { Origin: base } });
      assert.equal(denied.status(), 404, "private guide should be undiscoverable to another account");
      await other.goto(base + `/app/learning/${guideId}`);
      await other.getByText("Browser acceptance Rust foundations", { exact: true }).waitFor({
        state: "hidden", timeout: 8000,
      });
      await noOverflow(other);
    } finally { await stranger.close(); }
  });

  if (browserConsoleErrors.length) {
    console.error("Browser console error messages:", JSON.stringify(browserConsoleErrors.slice(-12)));
  }
  if (pageErrors.length) {
    console.error("Browser JavaScript errors:", JSON.stringify(pageErrors));
    report.push({ name: "browser JavaScript exceptions", result: "failed",
      error: pageErrors.join("\\n").slice(0, 3000) });
  }
  console.log("Browser scenarios executed: " + report.length +
    "; passed: " + report.filter(item => item.result === "passed").length +
    "; failed: " + report.filter(item => item.result === "failed").length);
  assert.equal(report.filter(item => item.result === "failed").length, 0,
    "Real-browser acceptance found issues; see results.json and browser trace.");
}
try {
  await run();
} catch (error) {
  console.error("FAIL browser scenario: " + stage, error);
  if (activePage) {
    console.error("Browser URL: " + activePage.url());
    try { console.error("Browser body excerpt: " + (await activePage.locator("body").innerText()).slice(0, 1800)); }
    catch {}
  }
  report.push({ name: stage, result: "failed", error: error.message });
  if (activePage) {
    try { await activePage.screenshot({ path: resolve(output, "failure.png"), fullPage: true }); }
    catch {}
  }
  process.exitCode = 1;
} finally {
  if (context) {
    try { await context.tracing.stop({ path: resolve(output, "browser-trace.zip") }); } catch {}
    await context.close().catch(() => {});
  }
  if (browser) await browser.close().catch(() => {});
  for (const item of servers) if (item.child.exitCode === null) item.child.kill("SIGTERM");
  const { writeFileSync } = await import("node:fs");
  writeFileSync(resolve(output, "results.json"), JSON.stringify(report, null, 2));
}
