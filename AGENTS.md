# Agent conventions

## Keep this file current

Update this file whenever its data becomes outdated — dependencies, commands,
config, project structure, test setup, or conventions. Stale data is worse than
no data: an outdated instruction actively misleads agents, so fix or remove it
in the same change that makes it stale.

## Bun only

This project runs, builds, tests, type-checks, lints, and formats with Bun. Do
not introduce Node-only workflows or separate tooling binaries.

| Task                        | Command                                            |
| --------------------------- | -------------------------------------------------- |
| Install                     | `bun install`                                      |
| Dev server                  | `bun run dev`                                      |
| Production build            | `bun run build`                                    |
| Start production server     | `bun run start`                                    |
| Preview production build    | `bun run serve`                                    |
| Tests                       | `bun test`                                         |
| Browser audit               | `bun run audit` (`audit:a11y`, `audit:lighthouse`) |
| Bundle budget + secret scan | `bun run budget` (after build)                     |
| Deploy to Cloudflare        | `bun run deploy` (`cf deploy --prebuilt`)          |
| Type check                  | `bun check`                                        |
| Lint                        | `bun lint`                                         |
| Format                      | `bun fmt` (`bun fmt --check` in CI)                |

There is no `typescript`, `tsc`, `oxlint`, `eslint`, `eslint-plugin-solid`,
`prettier`, `oxfmt`, `vitest`, or `jest` dependency. Do not add any of them,
and do not add their config files. `bunfig.toml` owns formatter, linter, and
test configuration; `tsconfig.json` is read by `bun check` and editors, with
`@types/bun` supplying Bun's APIs. `bun.lock` is the lockfile.

Audit-only dev dependencies are `axe-core`, `playwright-core`,
`chrome-launcher`, and `lighthouse`, run through Bun against the system
Chromium — they are not test runners and do not replace Bun's tooling. Every
script and audit helper must spawn Bun (`process.execPath`), never `node`.

### Command guard (environment-wide)

This machine blocks the Node toolchain — `node`, `nodejs`, `npm`, `npx`,
`pnpm`, `pnpx`, `yarn`, `yarnpkg`, and `corepack` — with wrappers in
`~/.local/bin` (installed live and from
`~/awfixeros/home-manager/bun-only.nix`; guard source:
`~/awfixeros/home-manager/bun-guard/guard.ts`). A blocked command exits **127**
and writes one JSON object to stderr:

```json
{
  "error": "blocked_node_tooling",
  "code": "BUN_ONLY",
  "blocked": "pnpm",
  "args": ["dlx", "create-vite"],
  "use": "bunx",
  "command": "bunx create-vite",
  "message": "`pnpm` is blocked in this environment. Use bunx instead: bunx create-vite",
  "reason": "...",
  "exit_code": 127
}
```

Read the `command` field and run that (`use` is `bun` or `bunx`). Never bypass
the guard with absolute paths, another shell, or a different package manager;
if a command fails with `BUN_ONLY`, rerun the suggested Bun equivalent. `bun`
and `bunx` are never blocked. Bun-installed global CLIs that carry a
`#!/usr/bin/env node` shebang (`wrangler`, `cf`, `stripe`, ...) keep working:
the guard detects scripts under `~/.bun/install/global` and re-execs them with
Bun.

| Blocked                                                                       | Use instead                                        |
| ----------------------------------------------------------------------------- | -------------------------------------------------- |
| `npm install` / `npm i pkg` / `npm add pkg`                                   | `bun install` / `bun add pkg`                      |
| `npm install -D pkg` / `pnpm add -D pkg` / `yarn add -D pkg`                  | `bun add -d pkg`                                   |
| `npm uninstall pkg` / `pnpm remove pkg`                                       | `bun remove pkg`                                   |
| `npm ci`                                                                      | `bun install --frozen-lockfile`                    |
| `npm run dev` / `npm test`                                                    | `bun run dev` / `bun test`                         |
| `npm exec -- tool`, `npx tool`, `pnpx tool`, `pnpm dlx tool`, `yarn dlx tool` | `bunx --bun tool` (or the raw local binary/script) |
| `node script.ts` / `node --test` / `node --run build`                         | `bun script.ts` / `bun test` / `bun run build`     |

### Raw commands, not wrappers

When a script or binary already exists, run it directly — do not add a
package-manager layer. Repo scripts run as raw Bun commands (`bun
scripts/audit.mjs`, `bun test`, `bun <file>`, `bun -e '<code>'`) or through
`bun run <script>` / the documented package scripts. Use `bunx --bun <tool>`
only for a package/CLI that is not installed. In code, spawn Bun with
`process.execPath` (as `scripts/audit/server.mjs` does), never `node`.

### Playwright and browser work

Never run `npx playwright`, `npx playwright test`, or `npm exec playwright` —
`npx` is blocked, and Playwright is already provided by the environment. Use
the raw available surface instead:

- **Interactive exploration**: use the `playwright` MCP server configured in
  `opencode.json` (local `playwright-mcp --headless --isolated`, Chromium).
  Drive it through the MCP browser tools, not through a shell package runner.
  MCP snapshots land under gitignored `.playwright-mcp/`.
- **CLI**: invoke the system `playwright` binary directly (`playwright
--version`, `playwright test ...`), or `bunx --bun playwright ...` when a
  different version is genuinely needed. `PLAYWRIGHT_BROWSERS_PATH` points at
  the Nix-installed browsers; `CHROME_PATH` selects a Chromium binary for the
  audit.
- **In Bun code and tests**: import `playwright-core` (project devDependency,
  as `scripts/audit/axe.mjs` does) or `playwright` (preinstalled through the
  Nix `NODE_PATH`) from Bun and launch the system Chromium via `findChrome()`
  in `scripts/audit/chrome.mjs`. Never run browser automation through `node`.
- **Repo browser work** goes through `bun run audit` /
  `bun run audit:a11y` / `bun run audit:lighthouse` (`scripts/audit.mjs`,
  Playwright + axe-core + Lighthouse) rather than ad-hoc scripts; extend
  `scripts/audit/axe.mjs` when a new route or interaction needs coverage.

## Do not install it if Bun can do it

Before adding a dependency, check whether Bun already provides the capability.
If Bun can do it, use Bun — do not install a package.

- Types: `bun check` — no `typescript`
- Lint: `bun lint` — no `eslint` / `oxlint`
- Format: `bun fmt` — no `prettier` / `oxfmt`
- Tests: `bun test` + `bun:test` — no `vitest` / `jest`
- Bundling/building: `bun build` where it fits — Vite remains because Solid's
  compiler, SSR server functions, and TanStack's route generator ship as Vite
  plugins (run it through Bun: `bunx --bun vite`)
- Running TypeScript: `bun <file>` — no `tsx` / `ts-node`
- Watch mode: `bun --watch` / `bun --hot` — no `nodemon`
- Env files: Bun loads `.env` automatically; `--env-file` when needed — no
  `dotenv`
- HTTP server: `Bun.serve` — no Express/Fastify unless a real requirement
- File I/O: `Bun.file` / `Bun.write` — no `fs-extra`
- SQLite: `bun:sqlite`
- Package runner: `bunx` (prefer `bunx --bun`) — no `npx` / `pnpx`

Dependencies that Bun cannot replace are still expected: Solid's compiler and
Vite plugin stack, the server rendering runtime (`solid-js`, `@solidjs/web`),
the TanStack pairing (`@tanstack/solid-router`, `@tanstack/solid-query`,
`@tanstack/router-plugin`, `filesystem-routing`), schema validation
(`valibot`), testing helpers (`@solidjs/testing-library`,
`@solidjs/diagnostics`), `jsdom` for Bun's DOM test environment, and the
audit-only browser tooling listed above. There is no component library, CSS
framework, state manager, or ORM.

## Project shape

- **Template**: a Solid 2 fullstack starter with TanStack Router owning
  routing, TanStack Query owning the client data cache, and Solid's server
  functions, single-flight mutations, sessions, typed env, and API routes
  intact. It is the base for new apps; keep the example small and honest so
  what it demonstrates is what new projects inherit.
- **Routing**: TanStack Router owns `src/routes`; `src/routeTree.gen.ts` is
  generated by `@tanstack/router-plugin` — never edit it manually. Routes:
  `/` (`index.tsx` — minimal acw-style typographic poster: `template`, serif
  caption, `/install.ts` + Cloudflare Workers rail; no nav or demo UI),
  `/users` (`users.tsx` — layout + session sign-in/out form + `UsersNav` +
  `<Loading><Outlet /></Loading>`),
  `/users/$id` (`users.$id.tsx` — detail + signed-in rename form), and
  `__root.tsx` (root layout with `<HeadContent />` and 404 boundary; **no nav
  or site chrome**). Route `head` options set a title and meta description;
  `src/Document.tsx` owns the HTML shell, dark `color-scheme`/`theme-color`,
  and default meta description.
- **Router + Query**: `src/router.tsx` is the shared router factory (context
  carries the `QueryClient`, `defaultPreload: 'intent'`,
  `disableGlobalCatchBoundary: true`). `src/lib/queries.ts` declares every
  read once as `queryOptions` wrapping a server function, plus `prefetch()`
  (loader prefetch hint that consults the flight gate). `src/App.tsx` creates
  one client `QueryClient`, configures the flight reporter, and creates the
  router — creating the router is the hydration boot. `src/setup.tsx` builds a
  fresh router + `QueryClient` per SSR request, awaits `router.load()`, folds
  redirect/status results onto the response, and renders
  `<QueryClientProvider><RouterProvider /></QueryClientProvider>`.
- **Single-flight**: `src/server-config.ts` registers the `sq` flight-data
  source with `registerFlightDataSource`; `src/lib/flight.ts` adds key-scoped
  collection (client inventory, declared recipes, whole-report drop past
  4KB). Mutations use `reload({ revalidate: key })` (see `src/lib/users.ts`);
  loaders are prefetch hints; components read with `useQuery` and update from
  the mutation response with no `invalidateQueries` call. Keep the base
  protocol and scoped extension intact and tested when touching flight.
- **Server functions & API routes**: `src/lib/users.ts` holds the RPC layer
  (`'use server'` functions, `GET(...)` for reads, plain async functions for
  mutations; `login`/`logout`/`renameUser` are authorized against the session
  server-side). `src/api/users.ts` is an API route — uppercase method exports
  under `src/api`, mounted at `/api` by `fileRoutes` in `vite.config.ts` and
  `createAPIHandler` in `src/middleware.ts`.
- **Sessions**: `src/server/session.ts` composes signed cookies from
  `@remix-run/cookie` over `getRequestEvent()`; it reads `SESSION_SECRET`
  from `virtual:solid-env/server` at module init (comma-separated newest-first
  secrets supporting rotation), enforces expiry server-side, and appends
  `set-cookie` to the outgoing response stub. Signed, not encrypted — never
  put secrets in the cookie payload.
- **Typed env**: `env.ts` declares the valibot Standard Schema (`server`
  vars read at boot from `process.env` via `virtual:solid-env/server`;
  `client` vars must use `VITE_` and are baked via
  `virtual:solid-env/client`). `solid-env.d.ts` is generated — do not edit it
  manually and keep it excluded from fmt/lint. Copy `.env.example` to `.env`
  and set `SESSION_SECRET`; server modules must import the server env module,
  never let secrets reach client graphs.
- **Data**: `src/server/db.ts` is the in-memory example backing store and
  imports `server-only`; keep server-only modules out of client graphs. Swap
  the Map for a real database in that file when a project needs one.
- **Document, CSS, assets**: `src/Document.tsx` is the HTML shell; it inlines
  `src/App.css` via `?raw` into `<head>` (one render-blocking request less),
  renders `<HydrationScript />`, and sets dark `color-scheme`/`theme-color` +
  default title/description. No CSS import in `src/App.tsx`; tokens and all
  styles live in `src/App.css` (no one-off colors, no webfonts, no icon
  libraries). Design is dark-only and follows the acw contract: pure
  black/white, system mono chrome/display next to Times/Georgia serif prose,
  hairline rules, zero-radius rectangles, CSS-only tick dial on the home
  poster, no nav, no gradients/shadows/accents. Respect `prefers-reduced-motion`
  and `prefers-contrast`; images carry `width`/`height` and meaningful `alt`
  text.
- **Template installer**: `scripts/install.ts` is the guided bootstrapper
  (`curl -fsSL https://template.acw.rest/install.ts | bun run -` or
  `bun scripts/install.ts`): asks for a project name, copies the template
  from the local checkout or GitHub tarball (excluding `.git`, `node_modules`,
  `dist`, `.cloudflare`, env secrets, audit results, and the installer
  itself), renames the package/app/Worker metadata, writes `.env` with a
  generated `SESSION_SECRET`, and optionally runs `bun install` and the
  initial git commit. It is excluded from generated projects;
  `scripts/install.test.ts` pins its helpers. The deployed template serves the
  same script raw at `/install.ts` via `src/middleware.ts`.
- **Cloudflare Workers + DNS**: `cloudflare.ts` declares the Worker
  (`solid-fullstack-tanstack-template`, `entrypoint: 'src/worker.ts'`,
  `compatibilityDate`, `domains: ['template.acw.rest']`, `SESSION_SECRET`
  secret binding) for the Vite plugin and `cf deploy --prebuilt`. It is a
  plain module (not `cloudflare.config.ts`) because
  `@cloudflare/vite-plugin` cannot load `cloudflare.config.ts` under Bun yet.
  `src/worker.ts` delegates to `virtual:solid-ssr-handler`;
  `src/middleware.ts` serves `/install.ts` before the API handler so dev,
  Node, and Worker all serve it identically. `vite.config.ts` registers
  `@cloudflare/vite-plugin` only for `CLOUDFLARE_BUILD=1` (`bun run
build:cloudflare`), so `bun run build` emits `.cloudflare/output/v1` Build
  Output alongside the Node server in `dist/` (`build:node`). `bun run
deploy` = build + `bunx --bun cf deploy --prebuilt --secrets-file
.env.production.json` (the secret file is gitignored). Cloudflare Custom
  Domains create the proxied DNS record and certificate automatically for
  `domains` — do not hand-create a duplicate CNAME. Cloudflare DNS zone
  `acw.rest` hosts `template.acw.rest`; the deploy script is Bun-only by
  using `--prebuilt` (cf's own build path delegates to `node`, which this
  environment blocks). `wrangler` is used for tail/inspection.
- **Testing & audit gear**: `src/test/a11y.ts` is the component-level axe gate
  (`expectNoAxeViolations`, `axe-core` in jsdom). `scripts/audit.mjs` +
  `scripts/audit/{chrome,routes,server,axe,lighthouse}.mjs` are the browser
  audit: axe on every route and interactive state (sign-in/sign-out, signed-in
  rename, 404), a 375px mobile pass (touch target size, overflow), keyboard
  focus traversal, no-JS SSR content, internal links + `/robots.txt`, security
  headers, API and `/install.ts` checks, plus Lighthouse budgets; routes live in
  `scripts/audit/routes.mjs`; the local Bun compression proxy fronts the built
  `dist/server/node.js` server spawned with Bun. `scripts/budget.mjs` enforces
  client asset budgets and scans the client bundle for `SESSION_SECRET` /
  `virtual:solid-env/server` leaks. `src/middleware.ts` adds baseline security
  headers (CSP, HSTS, nosniff, frame-deny, referrer/permissions policy, COOP)
  to every response. Reports land in gitignored
  `audit-results/{a11y,lighthouse,budget}.json`. CI runs the full battery
  including the browser audit and budget. `docs/testing.md` is the expanded
  manual; `docs/boundaries.md` is the boundary playbook.
- **Agent skills**: `.agents/skills/` (65 skills, discovered by OpenCode and
  other agents; excluded from fmt/lint in `bunfig.toml`, copied by the
  installer) carries the website-quality playbook: `quality-gate`, `testing`,
  `accessibility`, `performance`, `seo`, `security`, `forms`, `data`, `solid`,
  `bun`, `deploy`, `design*`, `animation*`, `landing-page`, `restraint`,
  `interface-feel`, etc. See `.agents/skills/README.md` for the task index and
  rename map. Use the matching skill before designing, auditing, or extending a
  capability; keep cross-skill references and the README map current when
  editing them.
- **Nix dev shell**: `flake.nix` provides Bun, Chromium, NixOS-patched
  Playwright browsers, `playwright-mcp`, and audit helpers, exports
  `PLAYWRIGHT_BROWSERS_PATH`/`CHROME_PATH`, and targets `x86_64-linux` +
  `aarch64-linux`. `.envrc` loads `.env`/`.env.local`, runs `use flake`, and
  adds `node_modules/.bin` to `PATH`. `flake.lock` is committed. Do not add
  Node.js or npm tooling to the shell — this template is Bun-only.

## Design & accessibility memo

Accessibility is a hard requirement, not a polish pass. Apply the contract
with framework semantics and verify it with the audit:

- One `<h1>` per page; sequential headings; landmarks (`header`, `nav`,
  `main`, `aside`, `footer`) — every page has exactly one visible `<main>` and
  `<h1>`. Sections that act as landmarks are labelled (`aria-labelledby`);
  buttons for actions, links for navigation; no nested interactive controls.
  Let real headings and paragraphs carry structure instead of styled `<div>`s.
- Every form control has a programmatic label (`<label for>` or
  `aria-label`); errors use text and an explicit message, not color alone;
  async errors use `role="alert"` as appropriate and say what failed and how
  to recover.
- Visible `:focus-visible` outline on every interactive element; never remove
  focus rings. Modal dialogs (`<dialog>`/`.showModal()`) move focus inside,
  close with Escape, and keep hidden panes `inert`.
- Body/soft copy meets WCAG AA contrast; use tokens in `src/App.css` instead
  of raw one-off color literals. Hit targets are at least 24×24 CSS px
  (axe target-size) and comfortable on touch.
- Icons are `aria-hidden`; icon-only buttons carry `.sr-only` text or
  `aria-label`; decorative dials/frames are hidden from AT. Images have
  meaningful `alt` (decorative images `alt=""`) and intrinsic
  `width`/`height` so layout does not shift.
- Use native semantics first: `<dialog>`, `<form>` with `<label>`,
  `autocomplete`/`inputmode`/`:user-invalid`, `<time datetime>`, `<dl>` for
  spec sheets, `<figure>`/`<figcaption>` for media, `<search>` for search.
  Forms expose pending state via `disabled`/`aria-busy`/status and preserve a
  designed no-JS fallback where practical.
- Respect `prefers-reduced-motion` and `prefers-contrast`; disable or shorten
  autonomous animation and transitions in CSS and JS. Theme toggling and nav
  transitions fall back to instant state changes when reduced motion is
  requested.
- Verification: run `bun run audit:a11y` (or `bun run audit`) after any UI,
  routing, head/meta, CSS, dialog, form, or theme change and require zero axe
  violations/custom check failures. Use role-based queries in component tests
  and `expectNoAxeViolations` in `src/test/a11y.ts` for fast fixture checks.
  The full browser audit remains authoritative for contrast, layout, focus,
  and real-browser behavior.

## Performance & diagnostics memo

Read the framework's performance guidance before optimizing reactive UI:
`https://docs.solidjs.com/guides/performance.md`,
`node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`,
`node_modules/@solidjs/diagnostics/README.md`, and
`node_modules/@solidjs/vite-plugin/README.md` (performance tracks/diagnostics
endpoint). Measure before changing: use the production profiler for real
timings and dev attribution/diagnostics for causes. Components in Solid run
once, so a slow page is rarely a component re-rendering; look for a hot
derivation, wide write/fan-out, rebuilt list rows, request waterfalls,
unsplit code, or a blocked streaming shell.

- Framework rules: name signals/memos/effects/stores (`{ name }`) so
  attribution is readable. Put shared or expensive derivations in
  `createMemo` and place equality gates on primitives (trim/lowercase text) so
  equal results stop propagation; a new array/object every run defeats the
  gate (`UNSTABLE_MEMO_OUTPUT`). Keep row identity for `<For>` by passing the
  store's objects rather than `map`-created copies (`UNSTABLE_LIST_IDENTITY`);
  keep per-row flags in a `createProjection` or store map keyed by id instead
  of every row reading one selected id (`HUGE_FAN_OUT`). Derive independent
  async reads from the same inputs so they start together and avoid serialized
  flights (`ASYNC_WATERFALL`); load into stores created from a function so
  refetches reconcile by id.
- Split code with `lazy`/dynamic import only at the boundary between what the
  first page shows and what it does not; preload on intent (`defaultPreload:
'intent'`). Wrap streamed regions in `<Loading>` boundaries so the initial
  shell does not wait on async data; give client-only reads their own
  boundary (`SSR_CLIENT_CONTENT_MASKED`), and avoid sequential boundary passes
  (`SSR_BOUNDARY_WATERFALL`). Avoid fallback flashes by preloading/caching or
  lifting the fetch, not by adding artificial delay. Mutations should
  acknowledge pending work with `isPending()`/`latest()`/optimistic stores
  rather than moving writes off the async path or untracking them
  (`SILENT_HOLD`, `toHaveNoSilentHolds`).
- Treat diagnostic/perf codes from dev/observe builds as real defects or
  costs: `STRICT_READ_UNTRACKED`, `UNTRACKED_READ_AFTER_AWAIT`,
  `PENDING_ASYNC_UNTRACKED_READ`, `REACTIVE_WRITE_IN_OWNED_SCOPE`,
  `NO_OWNER_*`, `HOT_SCOPE_RERUNS`, `HOT_SCOPE_TIME`, `WIDE_SCOPE_DEPS`,
  `HUGE_FAN_OUT`, `UNSTABLE_LIST_IDENTITY`, `UNSTABLE_MEMO_OUTPUT`,
  `EFFECT_RELAY_TEAR`, `SSR_BOUNDARY_WATERFALL`, `GRAPH_GROWTH`, etc. Fix
  according to `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`;
  use `captureArtifact`, `enablePerformanceTracks`, or the dev server
  `POST /__solid/diagnostics` (`begin`/`whyDidRun`/`costs`/`end`) for
  evidence, and put budgets in tests.
- Repo invariants that keep the template fast — do not regress them:
  `src/Document.tsx` inlines `src/App.css` (`?raw`) so there is no
  render-blocking stylesheet request; no webfonts, icon libraries, animation
  libraries, or new UI dependencies; route components stay code-split by the
  TanStack plugin; `prefetch()` only starts queries (never blocks navigation);
  `QueryClient` uses `staleTime: 30_000` so hydrated/flown data does not
  refetch on mount; lazy-load heavier route heads only at first-page
  boundaries; images carry dimensions and `loading="lazy"`/`decoding="async"`
  where below the fold.
- Performance budgets: Lighthouse via `bun run audit` — mobile performance
  ≥ 0.75, LCP ≤ 2.5s, TBT ≤ 1.5s, CLS ≤ 0.01 on every route; desktop
  performance ≥ 0.95, LCP ≤ 1.5s, TBT ≤ 300ms, CLS ≤ 0.01 on `/`
  (`AUDIT_DESKTOP=all` covers all routes); accessibility, best-practices, and
  SEO = 1. The mobile floor matches the fullstack acwrest budget because a
  hydrated router + Query runtime carries more JS than the static fofoods
  site (which holds 0.90); do not add runtime dependencies that push it lower,
  and do not loosen budgets without measured evidence in the change summary.
  Measure the production build, not dev (attribution adds overhead).

## Testing memo

`docs/testing.md` is the expanded manual for this memo (the TDD loop, recipes
per layer, boundary contract tests, and what to add with every change);
`docs/boundaries.md` is the boundary playbook. Read the framework's testing
guidance before writing tests:
`https://docs.solidjs.com/guides/testing.md`,
`node_modules/@solidjs/testing-library/README.md`, and
`node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`. The rules
that matter:

- Import test APIs from `bun:test`, never `vitest` or `jest`.
- `test-preload.ts` is registered in `bunfig.toml`. It compiles Solid TSX
  with `@solidjs/compiler` through Bun's plugin API (returning it to Bun as
  `ts` so remaining TypeScript syntax is stripped), resolves the browser/server
  dev builds of Solid, and maps `virtual:solid-env/server` to
  `test-env-server-stub.ts` (live `process.env` reads through a proxy). Keep
  that stub's contract in step with `env.ts`.
- Tests that render Solid components or touch the DOM opt into jsdom with
  Bun's supported marker comment `// @vitest-environment jsdom` on line 1 (the
  comment name is Bun's marker, not a Vitest dependency). Call `cleanup()` in
  `afterEach`; reset `document.documentElement.className`, `document.body`,
  `document.head`, and `localStorage` so the shared jsdom stays clean. No
  jest-dom matchers — assert on the DOM directly. `bun test` has no `--watch`
  flag; iterate with a file path or `-t '<pattern>'`.
- Solid batches reactive writes. After `fireEvent.click(...)` (or any event
  that writes state), call `flush()` before asserting the DOM; `flush()` does
  not wait for async work — use async queries or `resolve(fn)` for async
  memos/resources/transitions.
- Test like a user: `render(() => <Component />)` (a function, so Solid
  creates a reactive owner), query by accessible role/label, and assert
  visible text/state. Do not assert signal values, effect counts, or compiled
  output when public behavior gives the same evidence.
- Pick the smallest environment that exercises the behavior: jsdom for
  component DOM; browser mode (or the audit) when layout, CSS, focus,
  selection, or real browser APIs matter; a separate server test for server
  code. Stub `virtual:solid-env/server` in tests, set env before importing
  modules that read it at init, and reset modules/env/mocks in `afterEach`.
- Server request tests drive the real runtime cycle:
  `createRequestEvent` → handler inside `provideRequestEvent` →
  `commitEventResponse`, carrying `Set-Cookie` into the next request (see
  `src/server/session.test.ts`). Do not replace the request event with a plain
  object.
- Verify reactivity with evidence, not by eyeballing: wrap a scenario in
  `captureArtifact` from `@solidjs/diagnostics` and assert
  `expectNoDiagnostics`, `expectRerunBudget`, `expectNoWaste`,
  `expectNoSilentHolds`, etc. Name scopes (`createMemo(fn, { name: ... })`,
  `createSignal(0, { name: ... })`) so artifacts are readable. A bracketed
  diagnostic code is a defect: look it up in
  `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` and fix the
  cause; never suppress it (`untrack`, swallowing `NotReadyError`, etc.) to
  quiet a warning.
- Current coverage (45 tests, 8 files): `Counter.test.tsx` (click update +
  diagnostics rerun budget); `session.test.ts` (cookie attributes, round-trip,
  tamper/expiry rejection with fake timers, rotation, clearing, missing-secret
  failure, outside-scope errors, plus an independent `node:crypto` HMAC check
  of the cookie bytes/payload); `src/lib/flight.test.ts` (report encoding,
  ASCII escaping, 4KB whole-report drop, malformed/non-object report
  hardening, empty-declaration handling, scoped skip/recipes, recipe shape
  filtering, `serverQueryFn`, per-client gate isolation); `src/api/users.test.ts`
  (JSON shape/content type/fresh copies); `src/lib/validation.test.ts` (rename
  schema trim/bounds/non-Latin); `src/server/db.test.ts` (store contract);
  `env.test.ts` (SESSION_SECRET bounds, app-name default); `scripts/install.test.ts`
  (installer helpers). Server functions that use `GET(...)`/`'use server'`
  require the Solid compiler transform, so direct Bun imports cannot exercise
  them — their authorization paths are covered by the browser audit, and new
  pure logic should be extracted into plain modules with tests. Add focused
  tests for new loaders, API routes, or boundary contracts.
- Work test-first: reproduce every bug with a failing test before fixing it
  (the test stays as the regression guard); add the test for a new behavior
  in the same change; keep tests unchanged under refactors. Extend the closest
  existing suite rather than creating a parallel one. Assert behavior, not
  implementation details.
- Boundary changes (cross-service envelopes, external response shapes, webhook
  handlers, signed sessions) need contract tests computed with an independent
  implementation, never the production helper — see `docs/boundaries.md`.
- Full browser audits are executable specs: `bun run audit` builds and runs
  `scripts/audit.mjs` (axe on every route + interactive states, mobile pass,
  keyboard focus, no-JS, links/robots, security headers, Lighthouse budgets).
  `bun run audit:a11y` / `bun run audit:lighthouse` run one half;
  `AUDIT_URL`, `AUDIT_ROUTES`, `AUDIT_PORT`, `AUDIT_DESKTOP`, and threshold
  env vars are documented in `docs/testing.md`. The sweep covers `/`,
  `/users`, `/users/1`, `/users/2`, `/users/3`; interactive checks cover
  sign-in/sign-out on `/users`, signed-in rename on `/users/1`, `/nope` 404,
  `/api/users`, and the `/install.ts` installer route. Custom
  checks fail on missing title/description, wrong `lang`, missing responsive
  viewport meta, not exactly one visible `h1`/`main`, images without alt,
  duplicate ids, runtime console/page errors, horizontal overflow (desktop and
  375px mobile), missing/invalid security headers, broken internal links or
  `/robots.txt`, missing focus indicators or `:focus-visible`, and empty no-JS
  SSR content. `bun run budget` (also in CI) gates client asset size and secret
  leaks. **Keep every Lighthouse
  category at or above its budget** (a11y/best-practices/SEO = 1, mobile
  performance ≥ 0.75, desktop ≥ 0.95) and zero axe violations/check failures.
  After any UI, link, head/meta, CSS, or accessibility-sensitive change run at
  least `bun run audit:a11y`; run the full `bun run audit` before claiming
  done.

## Boundaries memo

A boundary is any seam where one service, process, or trust domain hands data
to another. This template has several: server functions (client RPC ↔ server
handler), API routes, the signed session cookie, the typed env schema, the
request event/response stub, and the single-flight response headers. Almost
every production incident class these apps can have — auth bypass, silent
data loss, replay, 500 cascades, budget regressions — is a boundary failure,
not an algorithm failure. "Optimizing a boundary" means making the seam
correct, reliable, and fast — in that order.

- Validate at the trust edge. External payloads and cross-service/request
  payloads get validated before use (`env.ts` valibot schema, defensive
  parsing of `X-Query-Flight`, checking session/user existence before
  mutation). Fail closed: auth-adjacent boundaries return 401/403/503 on
  missing or invalid credentials, never open.
- Make replay expensive: timestamp windows + body hashes (HMAC envelopes) or
  signed cookies + server-side expiry; use idempotency keys on every send.
- Every outbound call carries a timeout; stalled backends must not hang SSR.
  Sends are idempotent by key; retries re-run the same workflow instead of
  duplicating work.
- Errors at boundaries are caught, logged, and mapped to user-facing states;
  they never leak secrets, headers, or raw bodies. Secrets never cross a
  boundary in URLs, logs, or error messages — envelopes carry proof, never the
  secret itself.
- Every boundary has a pinning test with an independent implementation (e.g.
  `node:crypto` directly, never the production helper) asserting the
  canonical string, headers, exact bytes, and failure modes (unconfigured →
  fail closed, stale timestamp, tampered body, error mapping). Change both
  ends in one commit; update this file and `.env.example` for new secrets.
  See `docs/boundaries.md` for the workflow and templates.

## Working rules

- **Fix code, not tests/checks.** Never skip, delete, weaken, or rewrite a
  failing test, audit, budget, typecheck, or lint rule to get green; fix the
  root cause. If a test encodes wrong behavior, prove why, fix code and test
  together, and note the reason in the change. Suppressing a diagnostic,
  swallowing an error, adding `any`/casts, or loosening a budget is debt that
  punishes future you and the next agent.
- **Shortcuts compound; leave the camp cleaner.** Prefer small, focused,
  durable fixes over hacks, copy-paste, or hidden workarounds. Keep changes
  scoped and consistent with surrounding patterns/tokens. If you must
  deviate, explain it and add the test/doc that keeps the invariant true.
  Delete dead code you make obsolete; don't leave commented-out blocks or
  stale instructions.
- **Update the docs as you go.** Keep `AGENTS.md`, `README.md`,
  `docs/testing.md`, `docs/boundaries.md`, and `.env.example` in sync with
  your change; remove statements that are no longer true. Do not edit inside
  the generated `<!-- BEGIN solid-2.0-primer -->` … `<!-- END solid-2.0-primer -->`
  block — it is overwritten from the primer source; fix the source upstream or
  leave it to the sync. Point at framework docs/skills in `node_modules`
  instead of copying stale rules.
- **Verify before claiming done.** Run `bun run test`, `bun run check`,
  `bun run lint`, `bun run fmt --check`, and `bun run build`; for UI, routing,
  head/meta, CSS, theme, or accessibility-sensitive changes run
  `bun run audit` (or at least `bun run audit:a11y`, and Lighthouse when
  performance-related). Review `git diff`, keep secrets/`.env`/`audit-results/`
  out of commits, and state honestly what you ran and what you could not (e.g.
  no Chromium available).
- **Think for the next agent.** Read the installed framework
  skills/cheatsheet and nearby code before inventing a pattern; name reactive
  scopes; leave a regression test with every fix; document new invariants
  where a future agent will look. If something is genuinely ambiguous or
  consequential, ask rather than guessing silently.

## Platform-first

- Lean on modern browser features on the client and the platform/runtime
  features on the server wherever we can.
- Only write code for what the platform does not already provide. Prefer
  native browser/Web/runtime capabilities over dependencies, polyfills, and
  hand-rolled replacements.

## Formatting

- `singleQuote = true`; `bun fmt` uses the settings in `bunfig.toml`.
- Generated files (`**/*.gen.*`, `solid-env.d.ts`) and `dist` are excluded
  from formatting and linting. Run `bun fmt` after edits; do not hand-format
  around it.

<!-- BEGIN solid-2.0-primer -->
<!-- Generated by scripts/sync-agent-files.mjs from agents/solid-2.0-primer.md. Edit the primer and re-run; edits inside this block are overwritten. -->

<!-- Source of truth: packages/solid/skills/solid-2.0/SKILL.md in solidjs/solid (branch next). Copied here, minus its frontmatter, so templates carry it without a network; keep the two in step. -->

# Solid 2.0 for agents

Solid is not React, and 2.0 is not 1.x. Pattern-matching from either is the
dominant bug source. Every name below is a `solid-js` export unless noted;
DOM APIs (`render`, `hydrate`, `Portal`, `dynamic`) are in `@solidjs/web`.

## Three rules

1. **Props are read, not destructured; pass values, not accessors.**
   - Wrong: `function C({ name }) {}` and `<C value={count} />`
   - Right: `function C(props) { return <p>{props.name}</p>; }` and `<C value={count()} />`
2. **`createEffect` takes two functions: compute (tracks), then apply (side effects).**
   - Wrong: `createEffect(() => { el.title = count(); });`
   - Right: `createEffect(() => count(), v => { el.title = v; });`
3. **Stores are written through the draft.**
   - Wrong: `setStore("user", "name", "B")` or `setStore(produce(s => ...))`
   - Right: `setStore(s => { s.user.name = "B"; });`

## 1.x → 2.0 corrections

Nothing in the left column exists in 2.0.

| Wrong (1.x)                                    | Right (2.0)                                                       |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| `import { createStore } from "solid-js/store"` | `import { createStore } from "solid-js"`                          |
| `import { render } from "solid-js/web"`        | `import { render } from "@solidjs/web"`                           |
| `"jsxImportSource": "solid-js"`                | `"jsxImportSource": "@solidjs/web"`                               |
| `createEffect(fn)` (one argument)              | `createEffect(compute, apply)`                                    |
| `onMount(fn)`                                  | `onSettled(() => { setup(); return cleanup; })`                   |
| `createEffect(on(dep, fn))`                    | `createEffect(() => dep(), v => fn(v))`                           |
| `const [d] = createResource(id, fetchX)`       | `const d = createMemo(() => fetchX(id()))` under `<Loading>`      |
| `d.loading` / `d.error`                        | `<Loading>` or `isPending(() => d())` / `<Errored>`               |
| `refetch()`                                    | `refresh(d)` (`affects(d); refresh(d)` to read as pending)        |
| `<Suspense>` / `<SuspenseList>`                | `<Loading>` / `<Reveal>`                                          |
| `<ErrorBoundary>`                              | `<Errored fallback={(err, reset) => ...}>` (heals automatically)  |
| `<Index each={xs}>`                            | `<For each={xs} keyed={false}>`                                   |
| `batch(fn)`                                    | not needed: updates batch per microtask; `flush()` applies now    |
| `startTransition` / `useTransition`            | built-in transitions: `action(...)`, `isPending`, optimistic APIs |
| `createComputed`                               | `createMemo`, split `createEffect`, or `createSignal(fn)`         |
| `mergeProps` / `splitProps` / `unwrap`         | `merge` / `omit` / `snapshot`                                     |
| `produce`, `createMutable`, `modifyMutable`    | draft setters are the default in `createStore`                    |
| `createSelector`                               | `createProjection` (or `createStore(fn)`)                         |
| `<Ctx.Provider value={v}>`                     | `<Ctx value={v}>`                                                 |
| `classList={{ a: x() }}`                       | `class={{ a: x() }}` or `class={["base", { a: x() }]}`            |
| `use:dir={x}` / `attr:` / `on:` / `tabIndex`   | `ref={dir(x)}` / plain attributes / `onClick` / `tabindex`        |
| `onError` / `catchError`                       | `<Errored>` or `createEffect(c, { effect, error })`               |
| `from(source)` / `observable`                  | return an AsyncIterable from a computation                        |

Also:

- Reads lag writes: `setX(1); x()` still returns the old value until the
  microtask or `flush()`. In tests, `flush()` before asserting.
- No writes inside a memo, effect compute, or component body (dev throws).
  Write from event handlers, `onSettled`, or actions.
- No reactive reads at the top of a component body; read in JSX, a memo, an
  effect's compute, or hand a hook an accessor (`useThing(() => props.id)`;
  JSX props still take values). Flow callbacks (`<For>`, `<Show>`,
  `<Match>`) are owners, not tracking scopes: read their accessor arguments
  in JSX, not at the top.
- Never use `untrack` to silence `STRICT_READ_UNTRACKED`: the value still
  goes stale, and the warning was the only sign. Move the read instead (see
  that code's section in the diagnostics skill). Hooks and adapters take
  accessors and read them inside their own memos and effects.
- `<For>`: default gives a raw item and an index accessor; `keyed={false}`
  gives an item accessor and a plain number. `<Repeat>`: `i` is a number.
- `onClick={cond() ? a : b}` binds once; decide inside a stable handler.

## Primitives to reach for

| Primitive                                                          | Use                                                                                     |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| `createSignal(0)` / `createSignal(() => fetchUser(id()))`          | plain signal / writable derived value, sync or async; read by calling it                |
| `createMemo(() => fetchX(id()))`                                   | read-only derived value; a Promise result is pending until it lands                     |
| `createProjection(async () => api.list(), [], { key: "id" })`      | read-only derived store with keyed reconciliation                                       |
| `createOptimisticStore(() => api.list(), [])`                      | store whose optimistic writes revert when the transition settles                        |
| `action(function* (x) { write(); yield api.put(x); refresh(d); })` | mutation with transition coordination; optimistic writes go inside                      |
| `until(() => confirmed(), { timeout })`                            | Promise that resolves when a predicate turns truthy; `yield` it in an action            |
| `isPending(() => d())`                                             | true while a change to `d` is in flight (input changed or `affects()` declared)         |
| `latest(d)`                                                        | peek at the in-flight value during a transition                                         |
| `refresh(d)`                                                       | re-ask the source after a server write; quiet unless preceded by `affects(d)`           |
| `<Loading on={id()}>` `<Errored>` `<Reveal>` `<Repeat>` `<For>`    | async boundary (`on` re-arms it), error boundary, sibling order, range list, keyed list |

## Pointers

- Full reference: `node_modules/solid-js/CHEATSHEET.md`; the same text is
  the `solid-2.0-cheatsheet` skill in `node_modules/solid-js/skills/`.
- Diagnostics: dev builds print `[CODE] message` plus an `in <App> › …`
  owner line. The first report of each code ends with a footer naming
  `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`, one section
  per code (`STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`,
  `LOADING_ON_OUTSIDE_HOLD`, …). Fix the cause; never suppress a code.
- Evidence loops: `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`
  (`captureArtifact`). With `@solidjs/vite-plugin`'s `diagnostics` option the
  dev server answers `POST /__solid/diagnostics` (`begin`, `active`, `whyDidRun`,
  `costs`, `end`).
- Lint: `eslint-plugin-solid`, config `v2`
  (`import solid from "eslint-plugin-solid/configs/v2"`) or `v2-strict`.
- Docs: https://v2.solidjs.com (Solid 2.0 docs; `/llms.txt` and
  `/llms-full.txt` for agents). Migration guide: `documentation/solid-2.0/MIGRATION.md`
  in the repository.

<!-- END solid-2.0-primer -->
