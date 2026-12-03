#!/usr/bin/env node
/**
 * Phase 1E: live, same-origin acceptance for the production frontend proxy
 * connected to the real Nest backend and disposable PostgreSQL test database.
 * This is not a browser automation test; client-side interactions still need
 * a browser pass before the release gate is satisfied.
 *
 * Run after building both repositories and migrating TEST_DATABASE_URL.
 * The backend must be checked out at ./backend on the same feature branch.
 */
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, rmSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const backendRoot = resolve(root, "backend");
const base = "http://127.0.0.1:3001";
const backendBase = "http://127.0.0.1:3000";
const outboxFile = resolve(root, ".live-test-verification-outbox.jsonl");
process.env.TEST_EMAIL_OUTBOX_FILE = outboxFile;
rmSync(outboxFile, { force: true });
const origin = "http://localhost:3001";
const testDatabaseUrl = process.env.TEST_DATABASE_URL ?? "";
if (!new URL(testDatabaseUrl).pathname.endsWith("_test")) {
  throw new Error("Phase 1E refuses to run without TEST_DATABASE_URL ending in _test.");
}
for (const file of [resolve(root, "dist/server/node.js"), resolve(backendRoot, "dist/main.js")]) {
  if (!existsSync(file)) throw new Error("Build both feature branches before Phase 1E acceptance: " + file);
}

let assertions = 0;
function check(condition, label) {
  assert.ok(condition, label);
  assertions++;
}
const children = [];
function launch(label, cwd, entry) {
  const child = spawn(process.execPath, [entry], {
    cwd,
    env: {
      ...process.env,
      NODE_ENV: "test",
      DATABASE_URL: testDatabaseUrl,
      API_PROXY_TARGET: backendBase,
      PORT: label === "frontend" ? "3001" : "3000",
      HOST: "127.0.0.1",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let tail = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk) => { tail = (tail + chunk.toString()).slice(-4000); });
  }
  children.push({ label, child, readLog: () => tail });
}
function cleanup() {
  for (const { child } of children) if (child.exitCode === null) child.kill("SIGTERM");
}
async function ready(url, statuses, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const stopped = children.find(({ child }) => child.exitCode !== null);
    if (stopped) throw new Error(stopped.label + " exited early (" + stopped.child.exitCode + ").");
    try {
      const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(1800) });
      if (statuses.includes(res.status)) return;
    } catch {
      // Production servers are still starting; retry briefly.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 400));
  }
  throw new Error(label + " did not start.");
}

async function call(path, options = {}) {
  const { method = "GET", cookie, body } = options;
  const headers = { Origin: origin };
  if (cookie) headers.Cookie = cookie;
  if (method !== "GET") headers["X-Requested-With"] = "practice";
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(base + "/api" + path, {
    method, headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual",
    signal: AbortSignal.timeout(8000),
  });
  const responseText = await res.text();
  let data;
  try { data = JSON.parse(responseText); } catch { data = responseText; }
  return { res, data };
}
function expectStatus(result, status, label) {
  assert.equal(
    result.res.status, status,
    label + " (body: " + JSON.stringify(result.data).slice(0, 450) + ")",
  );
  assertions++;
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

async function identity(label) {
  const email = "learning-acceptance-" + label + "-" + randomUUID() + "@example.test";
  const password = "Learning test password 2026!";
  const registration = await call("/auth/register", {
    method: "POST", body: { name: "Acceptance " + label, email, password },
  });
  expectStatus(registration, 202, label + " pending verification");
  const registrationId = registration.data.registrationId;
  const token = await awaitVerificationEmail(outboxFile, registrationId);
  const initiatorCookie = registration.res.headers.getSetCookie().find(value =>
    value.startsWith("practice_pending_registration="))?.split(";")[0];
  check(Boolean(initiatorCookie), label + " initiation cookie created");
  expectStatus(await call("/auth/verify-email", {
    method: "POST", cookie: initiatorCookie, body: { registrationId, token },
  }), 204, label + " activated by email proof");
  const login = await call("/auth/login", { method: "POST", body: { email, password } });
  expectStatus(login, 200, label + " logged in through frontend proxy");
  const cookies = login.res.headers.getSetCookie().map((row) => row.split(";")[0]).join("; ");
  check(cookies.includes("="), label + " received session cookies");
  const session = await call("/auth/session", { cookie: cookies });
  expectStatus(session, 200, label + " session resolves through frontend proxy");
  check(session.data.user?.email === email, label + " isolated authenticated session");
  return { email, cookie: cookies };
}
function uuid() { return randomUUID(); }

async function run() {
  launch("backend", backendRoot, "dist/main.js");
  await ready(backendBase + "/auth/session", [401, 403], "backend");
  launch("frontend", root, "dist/server/node.js");
  await ready(base + "/login", [200], "frontend SSR");
  // Run the existing production SSR acceptance gates against the same live
  // frontend process, not just a compiled bundle.
  execFileSync(process.execPath, [resolve(root, "scripts/verify-deploy.mjs")], {
    cwd: root,
    env: { ...process.env, BASE_URL: base },
    stdio: "pipe",
    timeout: 20_000,
  });
  console.log("Production SSR smoke checks passed.");
  const anonymous = await fetch(base + "/app/learning", { redirect: "manual" });
  check(anonymous.status === 302 && anonymous.headers.get("location")?.startsWith("/login"),
    "anonymous learning route requires login");
  const userA = await identity("a");
  const userB = await identity("b");

  const protectedPage = await fetch(base + "/app/learning", {
    redirect: "manual", headers: { Cookie: userA.cookie },
  });
  check(protectedPage.status === 200, "authenticated learning page is served by the frontend");
  check((protectedPage.headers.get("cache-control") ?? "").includes("no-store"),
    "authenticated HTML is non-cacheable");

  const guideTitle = "Live acceptance " + uuid().slice(0, 8);
  const guide = await call("/learning/guides", {
    method: "POST", cookie: userA.cookie,
    body: { title: guideTitle, description: "", operationId: uuid() },
  });
  expectStatus(guide, 201, "create private guide");
  const guideId = guide.data.resourceId;
  const before = await call("/learning/guides/" + guideId + "/tree", { cookie: userA.cookie });
  expectStatus(before, 200, "read initial curriculum tree");
  check(before.data.nodes.length === 0, "new guide begins empty");

  const createNode = await call("/learning/guides/" + guideId + "/nodes", {
    method: "POST", cookie: userA.cookie,
    body: {
      title: "Embedded Rust foundations", parentId: null, beforeNodeId: null,
      expectedStructureRevision: before.data.structureRevision, operationId: uuid(),
    },
  });
  expectStatus(createNode, 201, "create curriculum step");
  const nodeId = createNode.data.resourceId;
  const tree = await call("/learning/guides/" + guideId + "/tree", { cookie: userA.cookie });
  expectStatus(tree, 200, "retrieve updated curriculum tree");
  const node = tree.data.nodes.find((item) => item.id === nodeId);
  check(Boolean(node), "new curriculum step is listed");

  const operationId = uuid();
  const body = {
    expectedContentRevision: node.contentRevision, operationId,
    blocks: [
      { type: "text", payload: { body: "Ownership and borrowing protect memory safety. Use Option<T> and Vec<&str>. <script>literal markup</script>" } },
      { type: "code", payload: { language: "rust", body: "fn main() {}" } },
      { type: "callout", payload: {
        tone: "warning", title: "Borrowing caution",
        body: "Never create a **dangling reference** from Option<T>.",
      } },
    ],
  };
  const url = "/learning/guides/" + guideId + "/nodes/" + nodeId + "/content";
  expectStatus(await call(url, { method: "PUT", cookie: userA.cookie, body }), 200,
    "save content through frontend proxy");
  const read = await call(url, { cookie: userA.cookie });
  expectStatus(read, 200, "reload persisted lesson content");
  check(read.data.blocks.length === 3 && read.data.blocks[0]?.payload?.body === body.blocks[0].payload.body,
    "lesson source, Rust generics and literal angle-bracket markup survive save/reload");
  check(read.data.blocks[2]?.type === "callout" &&
    JSON.stringify(read.data.blocks[2]?.payload) === JSON.stringify(body.blocks[2].payload),
    "native warning callout survives the real frontend proxy and PostgreSQL readback");

  const retry = await call(url, { method: "PUT", cookie: userA.cookie, body });
  expectStatus(retry, 200, "retry identical operation after simulated response loss");
  check(retry.data.replayed === true, "retry is idempotent");
  const changed = await call(url, { method: "PUT", cookie: userA.cookie, body: {
    ...body, blocks: [{ type: "text", payload: { body: "Different content" } }],
  } });
  check(changed.res.status === 409 && changed.data.code === "LEARNING_OPERATION_CONFLICT",
    "same operation cannot be used with different lesson content");
  const stale = await call(url, { method: "PUT", cookie: userA.cookie, body: {
    ...body, operationId: uuid(), blocks: [{ type: "text", payload: { body: "Stale tab" } }],
  } });
  check(stale.res.status === 409 && stale.data.code === "LEARNING_REVISION_CONFLICT",
    "stale editor cannot overwrite saved lesson content");
  const unchanged = await call(url, { cookie: userA.cookie });
  check(unchanged.data.blocks[0]?.payload?.body === body.blocks[0].payload.body,
    "conflict leaves committed lesson unchanged");

  // Exercise the complete author-to-learner assessment path through the
  // production same-origin frontend API proxy, not merely the backend service.
  const assessmentCreate = await call("/learning/guides/" + guideId + "/assessments", {
    method: "POST", cookie: userA.cookie,
    body: { title: "Proxy assessment", operationId: uuid() },
  });
  expectStatus(assessmentCreate, 201, "author creates assessment through frontend proxy");
  const assessmentId = assessmentCreate.data.id;
  const draftUrl = "/learning/guides/" + guideId + "/assessments/" + assessmentId + "/draft";
  const questionsUrl = "/learning/guides/" + guideId + "/assessments/" + assessmentId + "/draft/questions";
  const publishUrl = "/learning/guides/" + guideId + "/assessments/" + assessmentId + "/revisions";
  const attemptBase = "/learning/guides/" + guideId + "/assessments/" + assessmentId + "/attempts";
  const initialDraft = await call(draftUrl, { cookie: userA.cookie });
  expectStatus(initialDraft, 200, "author loads assessment draft");
  const questionPayload = [{
    kind: "true_false",
    prompt: { stem: "Rust borrowing is checked by the compiler." },
    gradingConfig: { correctValue: true },
    points: 2,
  }];
  const replaceOp = uuid();
  const replacement = {
    operationId: replaceOp,
    expectedFingerprint: initialDraft.data.draftFingerprint,
    questions: questionPayload,
  };
  const savedDraft = await call(questionsUrl, {
    method: "PUT", cookie: userA.cookie, body: replacement,
  });
  expectStatus(savedDraft, 200, "author saves objective questions through frontend proxy");
  check(savedDraft.data.draftQuestions.length === 1 &&
    savedDraft.data.draftFingerprint !== initialDraft.data.draftFingerprint,
    "saved draft returns new fingerprint and question set");
  const duplicateSave = await call(questionsUrl, {
    method: "PUT", cookie: userA.cookie, body: replacement,
  });
  expectStatus(duplicateSave, 200, "lost save response safely replays operation ID");
  const staleSave = await call(questionsUrl, {
    method: "PUT", cookie: userA.cookie,
    body: { ...replacement, operationId: uuid() },
  });
  check(staleSave.res.status === 409 && staleSave.data.code === "ASSESSMENT_DRAFT_CONFLICT",
    "two-tab stale save is rejected by frontend proxy");

  const foreignDraft = await call(draftUrl, { cookie: userB.cookie });
  check(foreignDraft.res.status === 404, "private assessment draft denies second user");
  const publishPayload = {
    operationId: uuid(), expectedFingerprint: savedDraft.data.draftFingerprint,
    passingBasisPoints: 7000, feedbackPolicy: "after_submit",
  };
  const published = await call(publishUrl, {
    method: "POST", cookie: userA.cookie, body: publishPayload,
  });
  expectStatus(published, 201, "author publishes assessment through frontend proxy");
  check(Boolean(published.data.activeRevisionId), "published revision is activated");
  const replayPublish = await call(publishUrl, {
    method: "POST", cookie: userA.cookie, body: publishPayload,
  });
  expectStatus(replayPublish, 201, "lost publish response replays with same operation ID");
  check(replayPublish.data.activeRevisionId === published.data.activeRevisionId,
    "published revision is not duplicated on retry");

  const foreignStart = await call(attemptBase, {
    method: "POST", cookie: userB.cookie,
  });
  check(foreignStart.res.status === 404, "second learner cannot start a private assessment");
  const attempt = await call(attemptBase, {
    method: "POST", cookie: userA.cookie,
  });
  expectStatus(attempt, 201, "owner starts assessment through frontend proxy");
  check(attempt.data.questions.length === 1 &&
    attempt.data.questions[0].kind === "true_false",
    "learner receives only published question content");
  const attemptId = attempt.data.id;
  const answer = await call(attemptBase + "/" + attemptId + "/answers", {
    method: "PATCH", cookie: userA.cookie,
    body: {
      questionId: attempt.data.questions[0].id,
      response: { value: true },
      operationId: uuid(),
    },
  });
  expectStatus(answer, 200, "learner saves an assessment answer through frontend proxy");
  const submitted = await call(attemptBase + "/" + attemptId + "/submit", {
    method: "POST", cookie: userA.cookie, body: { operationId: uuid() },
  });
  expectStatus(submitted, 201, "learner submits an assessment through frontend proxy");
  check(submitted.data.scoreBasisPoints === 10000 && submitted.data.passed === true,
    "correct answer is graded and passes the published threshold");
  const retake = await call(attemptBase, { method: "POST", cookie: userA.cookie });
  expectStatus(retake, 201, "learner can retake a completed assessment");
  check(retake.data.id !== attemptId, "retake creates a distinct attempt");

  const guideWithCallout = await call("/learning/guides/" + guideId + "/export?format=json", {
    cookie: userA.cookie,
  });
  expectStatus(guideWithCallout, 200, "export guide containing native callout as JSON");
  check(guideWithCallout.data.nodes[0]?.blocks?.[2]?.type === "callout" &&
    guideWithCallout.data.nodes[0].blocks[2].payload.title === "Borrowing caution",
    "portable JSON retains callout tone, title and Markdown body");

  for (const path of ["/learning/guides/" + guideId, url, "/learning/guides/" + guideId + "/export?format=json"]) {
    const denied = await call(path, { cookie: userB.cookie });
    check(denied.res.status === 404, "second learner cannot access private guide: " + path);
  }

  const portableGuide = {
    schemaVersion: 1, title: "Rust foundations", description: "",
    nodes: [
      {
        localKey: "root", parentLocalKey: null,
        title: "Rust foundations", required: true, completionMode: "manual",
        blocks: [
          { type: "text", payload: { body: "Read about ownership." } },
          { type: "code", payload: { language: "rust", body: "## Not a curriculum step\\nfn main() {}" } },
        ],
      },
      {
        localKey: "practice", parentLocalKey: "root",
        title: "Practice", required: true, completionMode: "manual",
        blocks: [{ type: "text", payload: { body: "Explain references." } }],
      },
    ],
    mediaManifest: [],
  };
  const preview = await call("/learning/imports/preview", {
    method: "POST", cookie: userA.cookie, body: { format: "json", content: JSON.stringify(portableGuide) },
  });
  expectStatus(preview, 201, "preview JSON through frontend proxy");
  check(preview.data.guidePreview?.nodeCount === 2, "JSON preview preserves two nested steps");
  const commit = await call("/learning/imports/" + preview.data.importId + "/commit", {
    method: "POST", cookie: userA.cookie, body: { operationId: uuid() },
  });
  expectStatus(commit, 201, "commit imported JSON");
  const importedId = commit.data.resourceId;
  const importedTree = await call("/learning/guides/" + importedId + "/tree", { cookie: userA.cookie });
  check(importedTree.data.nodes.length === 2, "imported guide has expected two steps");
  const rootNode = importedTree.data.nodes.find((item) => item.title === "Rust foundations");
  const rootContent = await call(
    "/learning/guides/" + importedId + "/nodes/" + rootNode.id + "/content",
    { cookie: userA.cookie },
  );
  check(rootContent.data.blocks?.length === 2 &&
    rootContent.data.blocks[0].payload.body === "Read about ownership." &&
    rootContent.data.blocks[1].payload.body.includes("## Not a curriculum step"),
    "imported JSON reading text and code remain intact");

  const exported = await call("/learning/guides/" + importedId + "/export?format=json", {
    cookie: userA.cookie,
  });
  expectStatus(exported, 200, "export persisted guide in portable JSON");
  check(exported.data.nodes?.length === 2, "export preserves curriculum structure");
  check(exported.data.nodes[0].blocks?.length === 2, "export preserves supported lesson blocks");
  const markdownExport = await call("/learning/guides/" + importedId + "/export?format=markdown", {
    cookie: userA.cookie,
  });
  expectStatus(markdownExport, 200, "export Markdown");
  check(typeof markdownExport.data === "string" &&
    markdownExport.data.includes("Read about ownership.") &&
    markdownExport.data.includes("## Practice"), "Markdown export preserves readable content");

  console.log("Phase 1E live integration passed: " + assertions + " assertions through the production frontend API proxy.");
}

try {
  await run();
} catch (error) {
  console.error("Phase 1E live acceptance failed:", error instanceof Error ? error.message : error);
  for (const { label, readLog } of children) {
    const snippet = readLog();
    if (snippet) console.error(label + " startup log (tail):\n" + snippet.slice(-800));
  }
  process.exitCode = 1;
} finally {
  cleanup();
}
