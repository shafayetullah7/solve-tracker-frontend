# Frontend production deploy

**Rendering policy:** Read [RENDERING_CONVENTIONS.md](../RENDERING_CONVENTIONS.md) before route, SEO, caching, authentication-rendering or deployment changes. Static-first, CSR for private/share-only pages, and request-time SSR only with explicit justification. [Rendering audit](./RENDERING_AUDIT.md) records the migration baseline. Existing SSR deployment and auth instructions describe current behavior until the migration is implemented and verified.

SSR Start mode via `@solidjs/vite-plugin` (not `@solidjs/start`). See [FRONTEND_CONVENTIONS.md](../FRONTEND_CONVENTIONS.md), [AUTH_CONVENTIONS.md](../AUTH_CONVENTIONS.md), and [API_CLIENT.md](../API_CLIENT.md) for architecture detail.

## Prerequisites

- **Node.js 26.13.1 (26.x)** (project runtime target; compatibility verification pending)
- **pnpm** (lockfile: `pnpm-lock.yaml`)
- After `pnpm build`:
  - `dist/client/` — hashed static assets
  - `dist/server/node.js` — production HTTP entry (`pnpm start`)

## Environment

Copy [.env.example](../.env.example) to `.env` in `solve-tracker-frontend/`:

| Variable | Required | Notes |
| --- | --- | --- |
| `API_PROXY_TARGET` | Yes for `dev`, `serve`, `start` | Backend **origin only** (e.g. `http://localhost:3000`). Used by Start middleware (`/api` → Nest) and SSR session probe (direct `GET /auth/session`). **Not** a `VITE_*` variable — set at **runtime** for Node (containers, systemd, etc.). |
| `VITE_PUBLIC_SITE_URL` | Yes for build | Single canonical public origin for metadata, sitemap and robots. HTTPS for deployment; loopback HTTP for local smoke builds. Rebuild when it changes. |
| `PORT` | No | Listen port for `node dist/server/node.js`. `pnpm start` sets **3001** by default. |
| `BASE_URL` | No | Reachable frontend server for smoke/verify scripts (default `http://127.0.0.1:3001`), not necessarily the canonical public origin. |
| `SEO_PUBLIC_ORIGIN` | No | Verifier-only override of the expected canonical origin, useful for negative tests; normally use the same `VITE_PUBLIC_SITE_URL` that was embedded at build time. |
| `VITE_BETA_FEEDBACK_URL` | No | **Build-time.** Optional `https://` or `mailto:` link on the learning welcome banner ([LEARNING_BETA_FEEDBACK.md](../../solve-tracker-backend/docs/learning/LEARNING_BETA_FEEDBACK.md)). |

**Learning guides UI** is always included in the frontend build. Hide learning at the product level only by deploying a **pre-learning** frontend commit (not supported on current `feature/learning-guides`). Backend APIs require learning migrations ([PRODUCTION.md](../../solve-tracker-backend/PRODUCTION.md)).

For GitHub Actions production image builds, set the required repository variable
`VITE_PUBLIC_SITE_URL=https://practice.aponika.com`. `VITE_BETA_FEEDBACK_URL`
is optional. The frontend always exposes Google sign-in and Discover. While the
backend retains its runtime switches, configure Google OAuth credentials and
set `GOOGLE_OAUTH_ENABLED=true` and `DISCOVER_MODE=full` on the backend. See
the [backend production guide](../../solve-tracker-backend/PRODUCTION.md).

### Learning beta cohort

1. **Staging:** migrate backend + deploy current frontend; follow [LEARNING_BETA_RUNBOOK.md](../../solve-tracker-backend/docs/learning/LEARNING_BETA_RUNBOOK.md).
2. **Production widen:** ship backend + frontend together; cohort is operational (invite list), not a build flag.
3. **Rollback:** redeploy prior **backend** image if APIs regress; frontend rollback only helps if an older build predates learning routes.
4. **Verify:** `node scripts/verify-learning-beta-flag-build.mjs` or `BETA_FLAG_BUILD=1 node ../solve-tracker-backend/scripts/verify-learning-7h.mjs`.

Backend in development must set **`FRONTEND_ORIGIN=http://localhost:3001`** so browser auth writes succeed. Production: see [solve-tracker-backend/PRODUCTION.md](../../solve-tracker-backend/PRODUCTION.md).

## Local production-like run

```text
Terminal 1 — Nest API (:3000)
Terminal 2 — frontend
  cd solve-tracker-frontend
  cp .env.example .env   # adjust API_PROXY_TARGET if needed
  pnpm install
  pnpm build
  pnpm start             # blocks; Listening on :3001
Terminal 3 — smoke
  cd solve-tracker-frontend
  node scripts/verify-deploy.mjs
```

Do **not** chain `pnpm start` with verify in one shell — `start` blocks.

## Production topologies

### Option A — Node SSR (recommended default)

Run the built server behind TLS termination (reverse proxy optional):

```bash
API_PROXY_TARGET=https://api.example.test PORT=3001 node dist/server/node.js
```

The Node process:

- Serves `dist/client` assets
- Streams a session-neutral shell; the auth gate probes eligible cookie-bearing documents only for HTTP redirects. Browser bootstrap resolves identity and page data.
- Proxies browser `/api/*` to `API_PROXY_TARGET` (same rewrite as dev)

### Option B — Edge split

Terminate TLS at the edge and route:

| Path | Upstream |
| --- | --- |
| `/api/*` | Nest (strip `/api` prefix to match [`config/start-middleware.ts`](../config/start-middleware.ts)) |
| Static assets | `dist/client` (immutable hashed files) |
| Document HTML | **Either** Node SSR (`dist/server/node.js`) **or** a deliberate static/SPA fallback |

Do not serve only `dist/client` from the current SSR build: a supported client-mode build and SEO-preserving delivery must first be verified. Same-origin `/api` remains mandatory.

**Shared contract:** the browser calls **same-origin** `/api/...`; Nest sees paths **without** the `/api` prefix; `FRONTEND_ORIGIN` on Nest equals the public browser origin.

## Landing HTML caching (verification gate)

Keep document responses private/no-store for now. Session-neutral rendering is necessary but not sufficient to enable a shared cache. Use standard reverse-proxy HTTP caching rather than a custom in-process HTML cache.

Before enabling it, verify production-built landing HTML across anonymous and authenticated requests, query strings and hosts. Confirm that no identity, Set-Cookie, request-specific hydration data or nonce is present. A per-response CSP nonce must never be reused through a shared cache; retain no-store when nonce-based CSP is used. Do not disable CSP to enable caching.

Once verified, cache only successful GET/HEAD HTML for the canonical host and exact root path without query parameters, initially for at most 60 seconds. Bypass requests with Cookie or Authorization, and responses with Set-Cookie, private/no-store, Vary: *, or nonce-bearing CSP. Respect upstream cache directives; never override them to force caching. Keep all other documents, redirects and APIs out of this cache. Purge on deployment and retain old hashed assets for the lifetime of cached documents. Verify cache hits, expiry, purge, hydration and account isolation before release.

## Security (SEC-1)

### TLS and cookies

- Public traffic must be **HTTPS**. Nest enforces `AUTH_COOKIE_SECURE=true` and `__Host-*` cookie names in production — see [solve-tracker-backend/PRODUCTION.md](../../solve-tracker-backend/PRODUCTION.md).
- Set Nest **`FRONTEND_ORIGIN`** to the exact browser origin (scheme + host + port, no path), e.g. `https://app.example.test`.

### Content-Security-Policy

**Option A — Node (opt-in):** set `ENABLE_NODE_CSP=1` at runtime. Start middleware assigns `event.nonce` and emits a baseline CSP on HTML responses (see [`config/node-csp.ts`](../config/node-csp.ts), [`config/start-middleware.ts`](../config/start-middleware.ts)). The Solid Start plugin applies the nonce to streamed scripts.

**Option B — Edge:** terminate TLS at your reverse proxy and attach CSP there instead. Do not enable `ENABLE_NODE_CSP` on Node if the edge already sends CSP (avoid duplicate policies).

### Trust proxy / forwarding headers

- By default the frontend **strips** client-supplied `X-Forwarded-*` / `Forwarded` before proxying to Nest so browsers cannot spoof client IP or scheme.
- Set **`TRUST_PROXY_HEADERS=1`** only when a **trusted** edge sits in front of Node and injects forwarding headers (e.g. for Nest rate limits or audit logs).

### SSR ops logging

- [`src/server-setup.ts`](../src/server-setup.ts) registers `configureServerErrors` to log request/render **failures** via [`ssr-request-log.ts`](../src/lib/server/ssr-request-log.ts): URL path and error message only — **never** `Cookie`, JWTs, or auth JSON bodies.

## Verification

With the server already running on the URL you intend to test:

```bash
node scripts/verify-deploy.mjs       # smoke-ssr + ssr-1 + ssr-2 + production SEO
pnpm verify:seo                      # standalone production HTTP SEO response checks
node scripts/verify-platform-api.mjs # catalog ↔ openapi.json ↔ CATALOG_SLUGS (no server)
node scripts/verify-ssr-1.mjs      # optional individual gates
node scripts/verify-ssr-2.mjs
BASE_URL=http://127.0.0.1:3001 node scripts/verify-deploy.mjs
```

`VITE_PUBLIC_SITE_URL` must match the canonical origin used during the **build**; its value need not match the local `BASE_URL` used to reach a test server. Rebuild after changing the public origin. The standalone verifier also accepts `SEO_PUBLIC_ORIGIN` as an explicit expected-origin override for regression tests, but does not change the build.

The HTTP checks cover landing HTML metadata, canonical/OG/Twitter URLs, JSON-LD, preview image, robots/sitemap, noindex/cache directives, auth redirects, and a real public 404. They do not establish live search-engine indexing, CDN redirects, HTTPS termination, real-user Core Web Vitals, or JavaScript-disabled browser rendering. See [scripts/README.md](../scripts/README.md) for usage.

After editing judge slugs or `urlHosts` in **solve-tracker-backend** `platform-catalog.ts`: run **`pnpm --dir ../solve-tracker-backend api:check && pnpm api:check && node scripts/verify-platform-api.mjs`** before release; deploy the backend so `GET /platforms` updates; run **`pnpm db:backfill:platform-slugs`** on prod if host rules changed.

Full auth checks beyond deploy smoke: backend on :3000, frontend `pnpm dev` or `pnpm start` on :3001, then `node scripts/verify-phase-4.7.mjs` and `node scripts/verify-ssr-2.mjs` as needed.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `EADDRINUSE` on 3001 | Another `pnpm dev` or `pnpm start` still bound. Stop it (`fuser -k 3001/tcp`), rebuild, restart. |
| `verify:ssr-2` detects `practice-auth-bootstrap` | Stale server binary — restart after `pnpm build`. |
| API/login failures with SSR up | Missing/wrong `API_PROXY_TARGET` or `FRONTEND_ORIGIN` on backend. |
| `API_PROXY_TARGET must be an explicit` on `pnpm dev` | Add `API_PROXY_TARGET=http://localhost:3000` to `.env` (copy from `.env.example`). Restart dev after creating `.env`. Dev also hydrates `.env` in SSR middleware if the Vite process did not. |
| Browser auth unavailable | Backend unreachable from Node (probe uses `API_PROXY_TARGET` directly). HTML may still stream; no server redirects are issued and the browser resolves auth. |
| Pages stuck on skeletons / login form does a native `GET /login?` | Hydration broke (console: "Hydration key miss" / "unclaimed server-rendered"). The server tree must match what the client entry hydrates — do not reintroduce `serverRenderSetup` wrappers around `<App />`. |
| `/app` redirect loop | Edge or CDN cached a `302`. Redirects from `authGate` are `private, no-store` with `Vary: Cookie`; the edge must honour them. |

## Continuous integration

[Production SEO and deployment QA](../.github/workflows/production-seo-qa.yml) runs on pull requests to `main`, pushes to `main` (and the SEO hardening branch during implementation), and manual dispatch. It installs pinned dependencies, runs `pnpm check`, builds the SSR frontend with an HTTPS test origin, starts the Node server, runs `node scripts/verify-deploy.mjs` (including `verify-seo.mjs`), and confirms an intentionally wrong canonical origin causes a failing verifier.

The workflow checks the repository build and loopback HTTP responses, **not** the deployed domain. At production release, verify the actual HTTPS host, canonical redirects, `/robots.txt`, `/sitemap.xml`, social image, Search Console indexing, and Core Web Vitals separately. Do not replace the CI test origin with an arbitrary production URL without a deliberate deployment verification design.

