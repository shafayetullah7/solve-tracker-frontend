# Frontend scripts

`package.json` exposes development tooling and the standalone `verify:seo` command. The complete deployment gate and other legacy verifiers run directly:

```bash
# from solve-tracker-frontend/
node scripts/verify-deploy.mjs          # production SSR + SEO response contract (server running)
pnpm verify:seo                         # standalone production HTTP SEO contract
node scripts/verify-ssr-2.mjs           # auth SSR / cache checks
node scripts/verify-phase-4.7.mjs       # auth gate: static + API races (backend :3000, dev :3001)
node scripts/verify-platform-api.mjs    # catalog ↔ openapi ↔ CATALOG_SLUGS
node scripts/verify-repo-paths.mjs      # route path conventions
```

Full catalog drift check before release:

```bash
pnpm --dir ../solve-tracker-backend api:check && pnpm api:check && node scripts/verify-platform-api.mjs
```

SEO checks require an already-running **production build**, not the Vite dev server. Set `BASE_URL` to its reachable origin (default `http://127.0.0.1:3001`) and `VITE_PUBLIC_SITE_URL` to the canonical origin embedded into that build; `SEO_PUBLIC_ORIGIN` optionally overrides the expected value for the verifier only. The value can be `http://localhost:3001` for local smoke builds or a real HTTPS origin in production. A different expected origin deliberately fails the check.

The dedicated `.github/workflows/production-seo-qa.yml` runs `pnpm check`, builds with a test origin, starts the Node server, executes `verify-deploy.mjs`, and proves a wrong origin fails `verify:seo`. Deployment itself must still validate the actual public domain, edge TLS and indexing independently.

Keep new verification commands in this file unless a top-level package script materially simplifies the existing workflow; `verify:seo` is the established exception.

Learning regression includes Vitest, backend integration, and the dedicated Chromium acceptance workflow where configured; the SEO HTTP gate itself uses built-in Node fetch and requires no browser automation.

Learning beta build-time flag audit (Phase 7H):

```bash
node scripts/verify-learning-beta-flag-build.mjs
```

Asserts learning is always on in the client bundle; wired from `solve-tracker-backend` via `BETA_FLAG_BUILD=1 node scripts/verify-learning-7h.mjs`.

## Workspace redesign QA

On the redesign branch, use the pinned Node and pnpm versions:

```bash
nvm use
node scripts/verify-workspace-redesign.mjs
```

The runner installs the frozen lockfile, typechecks, lints, runs Vitest and creates a production-mode smoke build with a local public origin. It fails at the first unsuccessful gate. It does not deploy or change the lockfile.

For SSR verification, start the built server with your existing local environment, then run `node scripts/verify-deploy.mjs` in another terminal. Authenticated browser verification requires a running compatible backend and a dedicated test account with representative data.

The branch-only Workspace redesign QA workflow runs the same runner on pushes to feature/workspace-redesign. A green run is not evidence of authenticated visual quality.
