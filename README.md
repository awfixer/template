> [!NOTE]
> hello, acw here. want to inform you that i am going to keep working on this as much as i can remember to. it will get dep bumps and i will perfect various aspects of it. open an issue if you want to add something, only i can open PRs.

# Solid 2 fullstack + TanStack template

A Solid 2 fullstack starter with [TanStack Router](https://tanstack.com/router)
owning routing and [TanStack Query](https://tanstack.com/query) owning the data
cache, hardened with the conventions proven in the acw apps: Bun-only tooling,
browser accessibility/Lighthouse audits, real-boundary tests, docs for agents,
and a Nix + direnv dev shell.

**Deployment contract:** there is a server. `vite build` emits static client
assets to `dist/client`, a request handler to `dist/server/server.js`, and,
via `start: { nodeServer: true }` in `vite.config.ts`, a ready-to-run server
at `dist/server/node.js` that `bun run start` runs. SSR is the default posture;
set `ssr: false` in `vite.config.ts` for a static shell + API server: pages
render on the client while server functions, single-flight, sessions, and API
routes keep working. Same template, one boolean.

## Create a new project

Run the installer from any directory (no checkout required):

```bash
curl -fsSL https://template.acw.rest/install.ts | bun run -
```

The template site is deployed as a Cloudflare Worker at
[template.acw.rest](https://template.acw.rest/), and its installer script is
served at [`/install.ts`](https://template.acw.rest/install.ts). It prompts
for a project name, copies the template to `./<name>` (renaming the package,
titles, env defaults, and Cloudflare Worker name), writes `.env` with a
generated `SESSION_SECRET`, then offers to run `bun install` and create the
initial git commit. Non-interactive options: `--name <name>`, `--dir <path>`,
`--yes`, `--skip-install`, `--skip-git`, `--source <dir>`, and `--help`. From
a checkout, run `bun scripts/install.ts`. The installer excludes local junk
(`.git`, `node_modules`, `dist`, `.cloudflare`, `.env*` except
`.env.example`, audit results) and removes itself from the generated project.

## Stack

- **Solid 2** (`solid-js` 2.x + `@solidjs/web`) and `@solidjs/vite-plugin`
  (turnkey streaming SSR, server functions, typed env, `src/Document.tsx`).
- **TanStack Router** (`@tanstack/solid-router` + `@tanstack/router-plugin`)
  owns `src/routes` and generates `src/routeTree.gen.ts` with full types and
  automatic code splitting.
- **TanStack Query** (`@tanstack/solid-query`) owns the client data cache;
  route loaders prefetch into it and components read with `useQuery`.
- **Valibot** declares the typed env schema in `env.ts`.
- **Bun only** for install, dev, build, tests, type-check, lint, format, and
  audit scripts. No TypeScript, ESLint/Oxlint, Prettier, Vitest, or Jest
  dependencies.
- **axe-core + Playwright + Lighthouse** behind `bun run audit` against the
  system Chromium, with a local Bun compression proxy fronting the built
  server.
- **Cloudflare Workers** deployment via `@cloudflare/vite-plugin` Build
  Output, a typed `cloudflare.ts` Worker config, and `cf deploy --prebuilt`;
  Custom Domains let Cloudflare manage DNS records and certificates.
- **Nix flake + direnv** supplying Bun, Chromium, and NixOS-patched Playwright
  browsers.

## Getting started

```bash
bun install
cp .env.example .env
# fill SESSION_SECRET (generate one: openssl rand -base64 32)
bun run dev
```

Open <http://localhost:3000>. With Nix + direnv, `direnv allow` enters the dev
shell (`.envrc` loads `.env` and `.env.local`, then `use flake`).

## Commands

| Task                        | Command                                            |
| --------------------------- | -------------------------------------------------- |
| Install                     | `bun install`                                      |
| Dev server                  | `bun run dev`                                      |
| Production build            | `bun run build`                                    |
| Run production server       | `bun run start` (`PORT` / `HOST`)                  |
| Preview production build    | `bun run serve`                                    |
| Tests                       | `bun test`                                         |
| Type check                  | `bun check`                                        |
| Lint                        | `bun lint`                                         |
| Format                      | `bun fmt` (`bun fmt --check` in CI)                |
| Browser audit               | `bun run audit` (`audit:a11y`, `audit:lighthouse`) |
| Bundle budget + secret scan | `bun run budget` (after build)                     |
| Deploy to Cloudflare        | `bun run deploy` (`cf deploy --prebuilt`)          |

No `typescript`, `tsc`, `oxlint`, `eslint`, `eslint-plugin-solid`, `prettier`,
`oxfmt`, `vitest`, or `jest` dependency exists; `bunfig.toml` owns formatter,
linter, and test configuration. `bun run check` reads `tsconfig.json` and
`@types/bun` supplies Bun's APIs. `bun.lock` is the lockfile.

## Who owns what

- **Solid + the plugin** own the RPC (`'use server'` functions compiled to
  typed fetches), the single-flight envelope, serialization, the turnkey
  entries, `src/Document.tsx`, sessions, and typed env.
- **TanStack Router** owns routing: the file-based route tree under
  `src/routes` (generated into `src/routeTree.gen.ts` by
  `@tanstack/router-plugin`), navigation, intent-based preloading, and
  automatic code splitting.
- **TanStack Query** owns the client data cache: route loaders prefetch into
  it, components read from it with `useQuery`, and everything the server hands
  back lands in it.

## Architecture

### Router + Query pairing

Every read is declared once in `src/lib/queries.ts` as `queryOptions` wrapping
a Solid server function. Route loaders are **non-blocking prefetch hints** —
`prefetch(queryClient, ...)` starts the fetch as navigation (or hover) begins
without holding navigation on it; components read with `useQuery` and suspend
at the read point. The `QueryClient` rides the router context
(`src/router.tsx`), which is the idiomatic TanStack pairing.

Mutations are Solid server functions through TanStack's `useMutation`. One
gotcha the routes call out: `mutationFn` is invoked with `(variables, context)`,
and a server function forwards every argument into the RPC — wrap it in an
arrow (`mutationFn: (fd: FormData) => renameUser(fd)`) so only your argument
crosses the wire.

### Single-flight mutations on a foreign router

When a mutation fires, the client transport asks the server to fold refreshed
data into the **same response**. The client opt-in is solid-query's own:
`QueryClientProvider` subscribes its named flight-data source (`"sq"`) while
mounted, and hydrates the cache from whatever payloads come back, with no
hand-rolled consumer. On the server, `src/server-config.ts` (wired via
`serverFunctions.serverSetup`) registers the matching producer with
`registerFlightDataSource`: solid-router's `loadFlightTarget` builds a fresh
TanStack router + QueryClient for the page the browser is on, with the
mutation's cookie effects already folded in, and runs its loaders;
solid-query's `dehydrateSettled` awaits the in-flight fetches and ships the
dehydrated cache as the payload.

Watch the network tab while renaming a user: exactly one
`POST /_server/data/<id>` (scripted calls have their own address under the
endpoint), and both the detail heading and the user list in the parent layout
update from that one response. The whole registration is ~15 lines of
composition; every moving part ships in the packages. A plain form POST
fallback is not wired in this template; if a page needs progressive
enhancement, point the form's `action` at the server function URL and wire the
`303 See Other` re-render path.

`src/lib/flight.ts` extends the base protocol with key-scoped collection: the
client inventory (cached query hashes) lets the collection gate skip
recomputing what the caller already holds, declared recipes re-execute
component-owned queries on the server, and oversized reports are dropped whole
instead of truncated. Undeclared mutations keep the full collection behavior.

### SSR under a router Solid doesn't own

The plugin's `start.serverRenderSetup` hook (`src/setup.tsx`) is the
per-request seam: it builds this request's router + QueryClient,
`await router.load()` starts the matched loaders' prefetches, and the returned
component renders in App's place inside the Document — the render begins while
the fetches are still in flight, each `useQuery` suspending on its own query.

The load's verdict rides the same seam. A server load never throws for
redirects — a `redirect()` from `beforeLoad` or a loader lands in
`router._serverResult` — so setup reads it after the load: a redirect folds
its `Location` and status onto the event's response head, and a render carries
its 200/404/500 the same way, so unknown URLs answer 404 instead of a
masquerading 200.

The SSR → client handoff is provider-owned on both layers, over the same
channel. `QueryClientProvider` streams each query's dehydrated entry into the
HTML stream as it settles, and the client provider primes its cache from those
entries as they arrive — per query, progressively, not a single end-of-render
blob. `RouterProvider` does the same for match state: as it renders, it
serializes each matched route's transferable state into Solid's hydration
registry, content-addressed by match id. No `dehydrate()` collector, no inline
`window.__QUERY_STATE__` or `window.$_TSR` script, and no client boot pass:
creating the router IS the hydration boot.

`disableGlobalCatchBoundary: true` in `src/router.tsx` is a semantic choice,
not a hydration workaround: without the router's global catch boundary, errors
bubble past the router to this app's own boundaries and stream handler instead
of stopping at the router's `ErrorComponent`.

### Routes

| Route         | Source                                        | What it is                                                   |
| ------------- | --------------------------------------------- | ------------------------------------------------------------ |
| `/`           | `src/routes/index.tsx`                        | Typographic poster: `template`, serif caption, install link. |
| `/users`      | `src/routes/users.tsx`                        | Session sign-in/out, user directory nav, `<Loading>` outlet. |
| `/users/$id`  | `src/routes/users.$id.tsx`                    | User detail and the signed-in rename mutation.               |
| anything else | `src/routes/__root.tsx` (`notFoundComponent`) | 404 boundary.                                                |
| `/api/users`  | `src/api/users.ts`                            | API route (`GET`) mounted under `/api`.                      |

### Sessions, env, API routes, server-only modules

- **Sessions**: `src/server/session.ts` composes signed cookies from
  `@remix-run/cookie` over the request event; `login`/`logout` write it,
  `getCurrentUser` reads it, `renameUser` is authorized against it server-side.
  `SESSION_SECRET` is comma-separated newest-first so secrets rotate without
  logging everyone out.
- **Typed env**: `env.ts` declares the schema; `virtual:solid-env/server` reads
  `process.env` at boot (that's where `SESSION_SECRET` comes from),
  `virtual:solid-env/client` is baked at build time. Copy `.env.example` to
  `.env` to get started.
- **API routes**: uppercase method exports under `src/api` (try
  `GET /api/users`), dispatched by the middleware chain. They live outside
  `src/routes` — that directory belongs to TanStack — so `fileRoutes` in
  `vite.config.ts` scans `src/api` and mounts it under `/api`. Test
  `src/api/users.ts` directly or through the audit's API check.
- **Server-only modules**: `src/server/db.ts` imports the `server-only`
  marker, so any path pulling it into the client bundle fails the build naming
  the importer.

### Document, CSS, assets

`src/Document.tsx` is the HTML shell: it inlines `src/App.css` via `?raw`
into `<head>` (no render-blocking stylesheet request), renders the dark
`color-scheme`/`theme-color`, the default meta description, and mounts
`<HydrationScript />`. All styles live in `src/App.css` with no webfonts,
icon libraries, or animation libraries.

The visual language follows the acw design contract: pure black canvas and
white ink, system monospace chrome/display type next to Times-style serif
reading prose, hairline rules, zero-radius rectangles, a CSS-only rotating
tick dial on the home poster, no site nav, and no colorful accents, gradients,
shadows, or glass cards. The home page is intentionally short: giant
`template` display type, the caption, and the `/install.ts` / Cloudflare
footer rail. Motion (the dial spin and control transitions) is disabled under
`prefers-reduced-motion`; contrast tokens strengthen under
`prefers-contrast: more`.

## Testing and audits

- `bun test` runs 45 tests across 8 files with `bun:test` in jsdom (no
  Vitest/Jest/TypeScript/ESLint/Prettier packages): the Counter component with
  Solid diagnostics rerun budgets; the single-flight contract suite
  (`src/lib/flight.test.ts` — report encoding, 4KB cap, malformed headers,
  scoped skip/recipes, per-client gate); the session boundary suite against the
  real `@solidjs/web` request/response runtime (including an independent
  `node:crypto` HMAC verification of the cookie bytes); the `/api/users`
  handler contract; the valibot rename schema; the in-memory store contract;
  the env schema; and the template installer's validation/copy/env tests.
  `test-preload.ts` compiles Solid TSX through `@solidjs/compiler`, maps
  `virtual:solid-env/server` to a live `process.env` proxy, and stubs the
  `server-only` marker for server-side tests.
- `bun run audit` builds and runs `scripts/audit.mjs`: axe-core via Playwright
  against the built server behind a Bun compression proxy on every route
  (`/`, `/users`, `/users/1`, `/users/2`, `/users/3`) and every interactive
  state (sign-in/sign-out, signed-in rename, `/nope` 404, `/api/users` JSON
  check, `/install.ts`), a 375px mobile pass with touch/target-size rules,
  keyboard-only focus traversal, no-JS SSR rendering, internal link +
  `/robots.txt` checks, security-header checks on HTML/API/install responses,
  and Lighthouse budgets.
- `bun run budget` reads `dist/client` and fails on client JS/CSS/asset budget
  overruns and on any `SESSION_SECRET` value or `virtual:solid-env/server`
  reference leaking into the client bundle.
- `src/middleware.ts` adds baseline security headers (CSP, HSTS,
  `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`,
  `Permissions-Policy`, COOP) to every response; the audit pins them.
- **Lighthouse budgets**: accessibility, best-practices, and SEO must be 1.0
  (100); mobile performance floor is 0.75 (`AUDIT_PERF_MIN`) with LCP ≤ 2.5s,
  TBT ≤ 1.5s, CLS ≤ 0.01; desktop runs `/` by default with performance ≥ 0.95,
  LCP ≤ 1.5s, TBT ≤ 300ms, CLS ≤ 0.01. The mobile floor matches the fullstack
  acwrest budget because the hydrated router + Query runtime carries more JS
  than the static fofoods site (which holds 0.90).
- `docs/testing.md` is the full guide: TDD loop, test recipes, audit tunables,
  and performance rules. `docs/boundaries.md` is the boundary contract
  playbook. `AGENTS.md` is the agent memo.
- Reports land in gitignored `audit-results/{a11y,lighthouse,budget}.json`. CI runs tests, check, lint, fmt, build, the browser audit, and the budget on every PR (`.github/workflows/ci.yml`).

### Agent skills

`.agents/skills/` ships the template's project-local skill library (65 skills,
discovered automatically by OpenCode and other agents): design, design-system,
design-review, animation, animation-review, accessibility, performance, SEO,
security, forms, data, testing, solid, bun, quality-gate, deploy, copy,
research, browser tooling, and more. It was assembled from the global skill
collection and the website environments, renamed to plain descriptive IDs, and
adapted to this template. See `.agents/skills/README.md` for the task index,
rename map, and what was intentionally left out. Skills are excluded from
`bun fmt`/`bun lint` via `bunfig.toml`; the installer copies them into every
generated project.

### Framework docs to read before UI or reactive work

- Solid 2 docs: <https://v2.solidjs.com> (`/llms.txt` and `/llms-full.txt` for
  agents).
- `node_modules/solid-js/CHEATSHEET.md` and
  `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`.
- `node_modules/@solidjs/testing-library/README.md` and
  `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`.
- `node_modules/@solidjs/vite-plugin/README.md`.

## Nix dev shell

`flake.nix` provides Bun, Chromium, NixOS-patched Playwright browsers,
`playwright-mcp`, and audit helpers (`git`, `jq`, `curl`), and exports
`PLAYWRIGHT_BROWSERS_PATH` and `CHROME_PATH`. `.envrc` loads `.env`/`.env.local`,
runs `use flake`, and adds `node_modules/.bin` to `PATH`. `flake.lock` pins
nixpkgs. Targets `x86_64-linux` and `aarch64-linux`; no Node.js toolchain is
included — this template is Bun-only.

## Deployment (Cloudflare Workers + DNS)

This template is optimized for **Cloudflare Workers**. `cloudflare.ts`
declares the Worker (`name`, `compatibilityDate`, `entrypoint: 'src/worker.ts'`,
bindings such as `SESSION_SECRET`, and `domains`). It lives in a plain module
because `@cloudflare/vite-plugin` cannot load `cloudflare.config.ts` under Bun
yet; `vite.config.ts` passes it to the plugin. `bun run build` emits Cloudflare
Build Output to `.cloudflare/output/v1` (`build:cloudflare`) alongside the Node
build at `dist/` (`build:node`).

```bash
# One-time: authenticate the Cloudflare CLI (or set CLOUDFLARE_API_TOKEN)
cf auth login

# Production secrets (gitignored; cf uploads SESSION_SECRET from this file)
cat > .env.production.json <<'EOF'
{ "SESSION_SECRET": "replace-with-openssl-rand-base64-32" }
EOF

bun run deploy
```

`bun run deploy` runs the Bun build and then
`bunx --bun cf deploy --prebuilt --secrets-file .env.production.json`. Using
`--prebuilt` avoids `cf` delegating its build to `node`, keeping the workflow
Bun-only; `cf` reads the Worker config recorded in Build Output and uploads
the Worker, assets, and secrets.

**Cloudflare DNS / Custom Domain:** set `domains` in `cloudflare.ts` (the
template defaults to `['template.acw.rest']`; the installer rewrites it to
`[]`). On deploy,
Cloudflare attaches the Worker as a Custom Domain, creates the proxied DNS
record in the zone, and issues the certificate automatically — do not create a
manual CNAME for the same hostname. The zone (`acw.rest`) must be active in
the same Cloudflare account. Use `domains: []` for no custom domain (set
`workersDev: true` if you want a `*.workers.dev` URL). To inspect the deployed
Worker and logs with Wrangler:

```bash
bunx wrangler tail solid-fullstack-tanstack-template
cf dns records list --zone acw.rest --name template.acw.rest
```

The Worker serves the same app as the Node fallback: `src/middleware.ts`
handles `/install.ts`, and `src/worker.ts` delegates everything else to
`virtual:solid-ssr-handler` (streaming SSR, server functions, sessions, API
routes, and static assets).

The Node server remains available for local/alternative hosts:

```js
import app, { handleRequest } from './dist/server/server.js';
// serve dist/client statically; everything else:
const response = await handleRequest(request);
const sameResponse = await app.fetch(request);
```

`dist/server/node.js`, emitted by `start: { nodeServer: true }`, is the Node
HTTP-server version of the same contract (run it with `bun run start`): static
`dist/client` (hashed assets immutable), everything else through
`handleRequest` with the raw Node request as `nativeEvent`; it also exports
`listener`, `createListener`, and `serve` for composing with an existing
server.

## Template notes

This repo is a GitHub template: run the installer above (or rename the
package, update `env.ts` / `.env.example` and `cloudflare.ts`, and
start replacing example users, sessions, and routes). The template demo is
deployed at [template.acw.rest](https://template.acw.rest/) on Cloudflare
Workers with Cloudflare DNS. See `AGENTS.md` for the full working rules and
`docs/` for the expanded testing and boundary guides.

CI runs a dedicated `format` job on same-repo pull requests: it runs
`bun fmt`, commits any formatter fixes with `[skip ci]`, and dispatches a
fresh run on the PR branch so the formatted tree is checked. Fork PRs stay
read-only and are check-only. Pushes and PRs run tests, typecheck, lint,
format check, and build.

## Links

- [Solid](https://www.solidjs.com/)
- [TanStack Router](https://tanstack.com/router)
- [TanStack Query](https://tanstack.com/query)
- [Bun](https://bun.com/docs)
