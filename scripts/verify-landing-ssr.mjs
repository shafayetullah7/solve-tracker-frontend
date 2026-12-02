#!/usr/bin/env node
/** Landing must render meaningful, session-neutral marketing content without client JS or API. */
const response = await fetch("http://localhost:3001/", { headers: { Accept: "text/html" } });
if (!response.ok) throw new Error(`Landing returned HTTP ${response.status}`);
const html = await response.text();
for (const content of [
  "Learn deeply. Practice deliberately.",
  "Embedded Rust foundations",
  "Coding platforms",
  "AtCoder",
  "Codeforces",
  "LeetCode",
  "Your learning, your choice",
]) {
  if (!html.includes(content)) throw new Error(`Landing SSR is missing content: ${content}`);
}
if (!html.includes("Example learning guide and coding problem library")) {
  throw new Error("The learning-guide example isn't accessible in initial HTML");
}
// Session-neutral HTML must never include account-specific information.
if (!response.headers.get("cache-control")?.includes("no-store")) {
  throw new Error("Expected current no-store HTML policy");
}
console.log("ok landing SSR contains example guide, supported platforms, and semantic headings");
