#!/usr/bin/env node
// Production document check: the early theme script must be nonce-authorized.
const response = await fetch("http://localhost:3001/login");
if (!response.ok) throw new Error("Login HTML was not served.");
const html = await response.text();
const csp = response.headers.get("content-security-policy") ?? "";
const nonce = /script-src[^;]*'nonce-([^']+)'/.exec(csp)?.[1];
const script = html.match(/<script\b[^>]*\bsrc="\/appearance-init\.js"[^>]*>/)?.[0];
if (!nonce || !script || !script.includes(`nonce="${nonce}"`)) {
  throw new Error("Prepaint theme initializer missing or not authorized by the CSP nonce.");
}
const initializer = await fetch("http://localhost:3001/appearance-init.js");
if (!initializer.ok || !(await initializer.text()).includes("practice.workspace.appearance")) {
  throw new Error("Theme initializer asset is missing.");
}
console.log("ok CSP-authorized prepaint theme initializer");
