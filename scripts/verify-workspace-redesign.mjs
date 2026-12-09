import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../", import.meta.url));
const expectedNode = readFileSync(new URL("../.nvmrc", import.meta.url), "utf8").trim().replace(/^v/, "");
const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const expectedPnpm = pkg.packageManager.replace(/^pnpm@/, "").split("+")[0];

function run(command, args, extraEnv = {}) {
  console.log("\n== " + command + " " + args.join(" ") + " ==");
  const result = spawnSync(command, args, { cwd, stdio: "inherit", env: { ...process.env, ...extraEnv } });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + " exited " + result.status);
}

try {
  if (process.versions.node !== expectedNode) throw new Error("Use Node " + expectedNode + " (nvm use).");
  const version = spawnSync("pnpm", ["--version"], { cwd, encoding: "utf8" });
  if (version.error || version.status !== 0 || version.stdout.trim() !== expectedPnpm) throw new Error("Use pnpm " + expectedPnpm + ".");
  run("pnpm", ["install", "--frozen-lockfile"]);
  run("pnpm", ["typecheck"]);
  run("pnpm", ["lint"]);
  run("pnpm", ["exec", "vitest", "run"]);
  run("pnpm", ["build"], { VITE_PUBLIC_SITE_URL: "http://localhost:3001", VITE_API_BASE_URL: "http://localhost:3000" });
  console.log("\nStatic checks, unit tests and smoke build passed. Start the built server and run node scripts/verify-deploy.mjs separately.");
} catch (error) {
  console.error("\nVerification stopped:", error.message);
  process.exitCode = 1;
}
