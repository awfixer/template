---
name: deploy
description: Build and deploy this template to Cloudflare Workers (or run the Node server) — `bun run build`, `build:node`/`build:cloudflare`, `cf deploy --prebuilt`, secrets file, custom domains/DNS, Worker entry and limits, and post-deploy verification. Use when preparing a release, changing cloudflare.ts/wrangler config, adding env secrets, or debugging deployment.
---

# Deploy

Two artifacts come out of one build:

- `bun run build:node` → `dist/server/node.js` (ready-to-run Node-compatible server with static assets) + `dist/client`. Run with `bun dist/server/node.js` (`bun run start`). Used by local audit.
- `bun run build` → both the Node output and `.cloudflare/output/v1` Build Output from `CLOUDFLARE_BUILD=1` + `@cloudflare/vite-plugin`. `src/worker.ts` delegates to `virtual:solid-ssr-handler`; `cloudflare.ts` declares the Worker.

## Config

- `cloudflare.ts` (not `cloudflare.config.ts` — the Vite plugin can't load `cloudflare.config.ts` under Bun) declares name, entrypoint `src/worker.ts`, `compatibilityDate`, `domains`, and the `SESSION_SECRET` secret binding. Update the Worker name/domain when bootstrapping a project.
- `domains: ['template.acw.rest']` makes Cloudflare create the proxied DNS record and certificate for a Custom Domain — do not hand-create a duplicate CNAME. The `acw.rest` zone hosts it.
- `src/middleware.ts` serves `/install.ts` before the API handler so dev, Node, and Worker behave identically.

## Deploy

```sh
bunx --bun cf login            # once, or set CLOUDFLARE_API_TOKEN
# put production secrets in .env.production.json (gitignored):
# { "SESSION_SECRET": "..." }
bun run deploy                 # = bun run build && bunx --bun cf deploy --prebuilt --secrets-file .env.production.json
```

- `--prebuilt` is required: cf's own build path delegates to `node`, which this machine blocks. The deploy script is Bun-only by design.
- Use `wrangler tail` for logs/inspection; `cf` is the deploy CLI here.
- Never commit `.env*` (except `.env.example`) or `.env.production.json`; never log secret values.
- Rotate `SESSION_SECRET` via a new secret deploy (`"new,old"` list) — old sessions stay valid until the old secret is dropped.

## Release checklist

1. `bun run test`, `check`, `lint`, `fmt --check`, `build` all pass locally (CI runs these).
2. `bun run audit` green (a11y, budgets, mobile, desktop) and `bun run budget` green.
3. Docs/README/AGENTS/`.env.example` updated for any env/config/route change; `cloudflare.ts` name/domain correct for the project.
4. Deploy; verify production URL: `/`, 404 route, `/api/users`, `/install.ts`, security headers, session cookie is `Secure; HttpOnly; SameSite=Lax`, no console errors, Lighthouse quick check.
5. Confirm `robots.txt`/sitemap/OG image resolve on the real domain (`seo`).

## Constraints to remember

- Workers have no filesystem; in-memory `src/server/db.ts` data is per-isolate and non-durable — use D1/KV/Durable Objects before storing anything real (`data`).
- Bundle size/CPU limits apply to the Worker; don't add heavy server dependencies.
- CI (`.github/workflows/ci.yml`) runs tests/check/lint/fmt/build and the browser audit job; keep the workflow Bun-only (`oven-sh/setup-bun`, `bun install --frozen-lockfile`).

## Related

`bun` (commands/guard), `quality-gate` (pre-ship proof), `security` (secrets/headers), `data` (durable storage).
