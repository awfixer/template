# Testing guide (for agents)

This is the expanded working guide behind the "Testing memo" in `AGENTS.md`.
The memo is the contract; this file is the manual. Read this before writing or
changing tests. `AGENTS.md` also carries the Solid 2.0 primer, the project
shape, and the accessibility/performance/working rules — keep the documents in
step when the architecture moves.

## The enforcement ladder

Every layer below is executable and must stay green. Lower layers are fast;
the browser audit is slow and thorough. Run the cheapest layer that can catch
your change, and the full battery before you claim done.

| Layer                  | Catches                                                                                       | Command                                 | Speed    |
| ---------------------- | --------------------------------------------------------------------------------------------- | --------------------------------------- | -------- |
| Typecheck              | wrong shapes, missing exports, broken virtual module types                                    | `bun run check`                         | seconds  |
| Lint                   | style drift, obvious footguns                                                                 | `bun run lint`                          | seconds  |
| Unit / component tests | DOM behaviour, reactive budgets, session boundary                                             | `bun test`                              | seconds  |
| A11y fixtures          | component-level axe violations                                                                | inside `bun test` (`src/test/a11y.ts`)  | in tests |
| Format                 | formatting drift                                                                              | `bun run fmt` (`bun fmt --check` in CI) | seconds  |
| Browser audit (a11y)   | real contrast, focus, ids, head/meta, overflow, 404s, mobile, keyboard, no-JS, links, headers | `bun run audit:a11y`                    | ~45 s    |
| Browser audit (full)   | the above + Lighthouse scores and Web Vitals on every page                                    | `bun run audit`                         | ~1–2 min |
| Bundle budget          | client JS/CSS/asset overruns + secret leaks in the client bundle                              | `bun run budget` (after build)          | ~1 s     |
| Report freshness       | read `audit-results/a11y.json`, `lighthouse.json`, `budget.json`                              | written by the audit/budget             | —        |

CI (`.github/workflows/ci.yml`) runs all of these on every PR: the `check` job
runs tests/check/lint/fmt/build, and the `audit` job installs Chrome and runs
`scripts/audit.mjs` + `scripts/budget.mjs` (uploading `audit-results/`).

The audit floor is part of the spec: **accessibility, best-practices, and SEO
must be 1.0 (100)**; mobile performance defaults to ≥ 0.75 with LCP ≤ 2.5s,
TBT ≤ 1.5s, CLS ≤ 0.01; desktop performance (`/` by default) requires ≥ 0.95
with LCP ≤ 1.5s, TBT ≤ 300ms, CLS ≤ 0.01. The mobile floor matches the
fullstack acwrest budget because a hydrated router + Query runtime carries
more JS than the static fofoods site (which holds 0.90). Zero axe violations or
custom check failures are allowed. The current suite passes 45 tests across 8
files, 19 axe page/state checks (5 desktop routes + 5 mobile routes, signed-in,
renamed, 404, API, install, keyboard focus, no-JS, links/robots, security
headers), 5 mobile Lighthouse runs, and 1 desktop Lighthouse run; `bun run
budget` gates client bytes and scans for secret leaks.

## The TDD loop, adapted to this repo

**For every bug:** reproduce with a failing test first. Write the smallest
test that fails for the right reason, watch it fail, then fix the code. The
test stays as the regression guard. Do not fix first and backfill the test.

**For every new behaviour:** add the test in the same change as the code, and
keep the suite green at every step you would be comfortable pushing. A feature
without a test is not done.

**For every refactor:** the tests are the spec. They must pass _unchanged_.
If you find yourself editing a test to make a refactor pass, stop: either the
test was testing implementation (rewrite it as behaviour first, then refactor),
or the refactor changed behaviour (then it is not a refactor).

Commands:

```bash
bun test                                      # full run
bun test src/server/session.test.ts           # one file
bun test -t "session helper"                  # one test-name pattern
bun run check                                 # typecheck
bun run lint                                  # lint
bun run fmt                                   # format
bun run audit:a11y                            # build + axe/checks only
bun run audit                                 # build + axe + Lighthouse
```

Red → green → refactor works against the whole suite, but iterate against the
single file until green, then run the full battery.

## How Bun runs these tests

There is no Vitest, Jest, TypeScript, ESLint, or Prettier dependency. Bun's
built-in test runner, type checker, linter, and formatter do the work. The
environment also guards against `node`/`npm`/`npx`/`pnpm`/`pnpx`/`yarn`/
`corepack` (they exit 127 with a JSON error naming the Bun replacement) — run
raw Bun commands, use `bunx --bun` only for uninstalled tools, and never run
`npx playwright` (use the Playwright MCP, the system `playwright` binary, or
`playwright-core` from Bun as the audit scripts do).

- `bunfig.toml` sets `[run] bun = true`, formatter/linter ignores (generated
  files, `dist`, `solid-env.d.ts`), and `[test] preload = ["./test-preload.ts"]`.
- `test-preload.ts` is a Bun preload plugin. It compiles Solid TSX through
  `@solidjs/compiler` and hands the result back to Bun with `loader: 'ts'` so
  the remaining TypeScript syntax is stripped (the Solid compiler transforms
  JSX and preserves types), resolves the browser/server dev builds of Solid in
  files that opt into a DOM, and resolves the server build everywhere else.
  It also maps `virtual:solid-env/server` to `test-env-server-stub.ts` — a live
  `process.env` Proxy so tests can set env per test, honoring the same
  contract as the Vite plugin. Keep that stub in step with `env.ts`.
- **DOM tests** opt in with Bun's marker comment on the first line:
  `// @vitest-environment jsdom`. The comment name is Bun's marker; it does not
  imply a Vitest dependency. Call `cleanup()` in `afterEach`.
- Matchers come from `bun:test`. There is no jest-dom matcher pack in this
  repo — assert on the DOM directly (`expect(button.textContent?.trim()).toBe(...)`).
  `bun test` has no `--watch` flag; iterate with a file path or `-t`.
- The jsdom tests may emit `Not implemented: HTMLCanvasElement's getContext()`
  lines from axe-core; they are jsdom noise, not failures. Layout and contrast
  rules are disabled in jsdom by `src/test/a11y.ts` and enforced by the browser
  audit instead.
- `bun:test`'s `vi` compatibility helpers (`vi.useFakeTimers`,
  `vi.setSystemTime`, `vi.resetModules`) are available for server tests that
  need controllable time or fresh module init.

## Where tests live (and why)

- **Component tests**: `src/components/*.test.tsx`.
  - `Counter.test.tsx` pins the visible click update in jsdom and wraps a
    click in `captureArtifact` from `@solidjs/diagnostics` to assert
    `expectNoDiagnostics` and `expectRerunBudget(artifact, 1)` — one click
    re-runs one scope, the button text binding, and nothing else.
- **Server boundary tests**: `src/server/*.test.ts`.
  - `session.test.ts` drives the real `@solidjs/web` runtime cycle:
    `createRequestEvent` → handler inside `provideRequestEvent` →
    `commitEventResponse`, carrying `Set-Cookie` into the next request. It pins
    signed cookie attributes, round-trip reads, tampered/foreign/absent cookie
    rejection, server-side expiry with fake timers, secret rotation
    (`"new,old"` verifies old cookies, `"new"` drops them, fresh cookies use
    the first secret), clearing, missing-`SESSION_SECRET` module-init failure,
    and outside-request-scope errors. It reloads `./session` via
    `vi.resetModules()` so each test pins its own secret list through the live
    env stub.
- **Page / route tests**: add them when adding routes or UI. Render the page
  component directly in jsdom, assert headings, copy, links, and
  `expectNoAxeViolations(container)`; use role-based queries. For full-page
  behaviour (layout, focus, theme, navigation, server flows), extend the
  browser audit instead of trying to reproduce a browser in jsdom.
- **API route tests**: if a route has contracts beyond the audit's smoke
  check, test the exported `GET`/`POST` handler directly with a `Request`,
  asserting status, JSON shape, and failure modes. No network in unit tests —
  stub `fetch`.
- **Single-flight contract tests**: `src/lib/flight.test.ts` pins the client
  report encoder (inventory, active recipes only, non-ASCII escaping, 4KB
  whole-report drop, untouched non-flight requests), server plan hardening
  (malformed/null/partial reports, empty declarations, scoped skip, recipe
  shape filtering), `serverQueryFn`, and per-client gate isolation.
- **API/validation/data/env tests**: `src/api/users.test.ts` (JSON shape,
  content type, fresh copies), `src/lib/validation.test.ts` (rename schema
  trim/bounds/non-Latin), `src/server/db.test.ts` (store seam contract),
  `env.test.ts` (SESSION_SECRET bounds, app-name default).
- **Template tooling tests**: `scripts/install.test.ts` tests the installer
  against a temp fixture — project-name validation/slug suggestions, CLI flag
  parsing, copy exclusions (`.git`, `node_modules`, `.cloudflare`, `.env*`
  except `.env.example`, audit results, the installer itself),
  metadata/README/env/`cloudflare.ts` rewriting, `.env` secret
  generation, and target-directory availability. If you change the installer
  or the files it rewrites, extend this suite.

## Recipes by layer

### Component tests (`src/components/*.test.tsx`)

- Begin with `// @vitest-environment jsdom`; `cleanup()` in `afterEach` and
  reset `document.documentElement.className`, `document.body.innerHTML`,
  `document.head`, and `localStorage` when tests share DOM state.
- `render(() => <Component />)` — a function, so Solid creates a reactive
  owner inside the test scope.
- Solid batches reactive writes: after `fireEvent.click(...)` (or any event
  that writes state), call `flush()` from `solid-js` before asserting the DOM.
  `flush()` does not await async work — use async queries or `resolve(fn)` for
  async memos/resources/transitions.
- Wrap reactive scenarios in `captureArtifact` and assert budgets with
  `expectNoDiagnostics` / `expectRerunBudget` / `expectNoWaste` /
  `expectNoSilentHolds` from `@solidjs/diagnostics`. Name scopes
  (`createSignal(0, { name: 'count' })`) so artifacts are readable.
- Add `expectNoAxeViolations(container)` from `src/test/a11y.ts` for cheap
  fixture checks (missing labels, roles, duplicate ids, etc.).

### Server boundary tests (`src/server/*.test.ts`)

- Drive the real runtime cycle as `session.test.ts` does; never replace the
  request event with a plain object.
- Set env before importing modules that read it at init, and reset modules /
  env / mocks in `afterEach`. The stub is a live `process.env` proxy.
- Compute signed-envelope expectations with an independent implementation
  (`node:crypto` directly), never the production helper. Assert canonical
  strings, headers, exact bytes, and failure modes (unconfigured → fail
  closed, stale timestamp, tampered body, error mapping).
- See `docs/boundaries.md` for the boundary inventory and workflow.

### Server functions, loaders, and API routes

- `src/lib/users.ts` holds the `'use server'` RPC layer (`GET(...)` reads plus
  `login`/`logout`/`renameUser` mutations authorized against the session).
  `src/lib/queries.ts` wraps reads as `queryOptions`; `src/server-config.ts`
  and `src/lib/flight.ts` own single-flight collection.
- When adding a read: declare it in `src/lib/queries.ts`, wrap in
  `queryOptions` (or `serverQueryFn` if it is component-owned outside every
  loader), prefetch it in the route loader, read it with `useQuery`, and add a
  test for its contract. When adding a mutation: call `reload({ revalidate:
key })` with the declared key, call it through `useMutation` with an arrow,
  and test authorization + invalidation scope.
- When adding a route: update `scripts/audit/routes.mjs` with the new path,
  add/update a page test if the component can render standalone, and run the
  a11y audit. When adding an interactive state, add it to
  `scripts/audit/axe.mjs`.

## Audits as executable specs

`bun run audit` builds the app and runs `scripts/audit.mjs`: axe-core via
Playwright on every route and interactive state, plus Lighthouse with budgets.
The audit is the source of truth for layout, contrast, focus, overflow, head
metadata, and performance; a component fixture cannot replace it.

- **`bun run audit`** — build + axe + Lighthouse (mobile on every route,
  desktop on `/`). `--only=a11y` / `--only=lighthouse` select one half;
  `bun run audit:a11y` and `bun run audit:lighthouse` are script aliases.
- **Server under test**: unless `AUDIT_URL` is set, `scripts/audit/server.mjs`
  starts the built production server (`dist/server/node.js`) with **Bun**
  (`process.execPath`, never `node`) on `AUDIT_PORT` (default 4173), behind a
  local Bun compression proxy that serves brotli/gzip like an edge deploy. The
  server loads `.env` (Bun does this automatically), so `SESSION_SECRET` must
  be set locally or in the environment.
- **Routes**: `scripts/audit/routes.mjs` lists every page route: `/`, `/users`,
  `/users/1`, `/users/2`, `/users/3`. New routes go there (or override with
  `AUDIT_ROUTES=/foo,/bar`).
- **Accessibility (`scripts/audit/axe.mjs`)**: axe with `wcag2a`, `wcag2aa`,
  `wcag21a`, `wcag21aa`, `wcag22aa`, and `best-practice` tags on every route,
  plus custom checks (non-empty title and meta description, `<html lang="en">`,
  responsive viewport meta, exactly one visible `<h1>` and `<main>`, every
  `<img>` has `alt`, no duplicate ids, no runtime console/page errors, and no
  horizontal overflow). A 375×667 touch-enabled mobile pass audits every route
  again (motion enabled, target size, overflow). A keyboard pass tabs through
  every route and requires `:focus-visible` plus a visible focus indicator. A
  no-JS pass asserts SSR `h1`/`main`/text render with JavaScript disabled.
  Internal links are crawled same-origin and `/robots.txt` must return 200.
  Security headers are pinned on `/`, `/api/users`, and `/install.ts`.
  Interactive states: **signed in** (sign-in mutation on `/users` updates the
  session UI via single-flight, then axe), **signed-in rename** (sign in on
  `/users`, open `/users/1`, rename and assert the heading updates, then
  axe), **`/nope` 404** (real 404 status + page checks), **`/api/users`**
  (200, JSON content type, 3 users), and **`/install.ts`** (200, text/plain,
  Bun shebang, public template URL, HEAD works). Writes
  `audit-results/a11y.json`.
- **Lighthouse (`scripts/audit/lighthouse.mjs`)**: uses system Chromium via
  `chrome-launcher` and `lighthouse`. Budgets: mobile performance ≥ 0.75
  (`AUDIT_PERF_MIN`), desktop performance ≥ 0.95 (`AUDIT_DESKTOP_PERF_MIN`);
  accessibility, best-practices, and SEO must be 1 on both. Vitals: mobile
  LCP ≤ 2.5s, TBT ≤ 1.5s, CLS ≤ 0.01; desktop LCP ≤ 1.5s, TBT ≤ 300ms,
  CLS ≤ 0.01. Mobile runs every route; desktop runs `/` by default
  (`AUDIT_DESKTOP=all` covers every route, `AUDIT_DESKTOP=none` skips desktop).
  Writes `audit-results/lighthouse.json`.
- **Tunables**: `AUDIT_URL`, `AUDIT_PORT`, `AUDIT_ROUTES`, `AUDIT_PERF_MIN`,
  `AUDIT_LCP_MS`, `AUDIT_TBT_MS`, `AUDIT_CLS`, `AUDIT_DESKTOP`,
  `AUDIT_DESKTOP_PERF_MIN`, `AUDIT_DESKTOP_LCP_MS`, `AUDIT_DESKTOP_TBT_MS`,
  `CHROME_PATH`. Chromium is auto-detected (system
  `/run/current-system/sw/bin` first); set `CHROME_PATH` when running
  elsewhere.
- **Keeping the budget**: `src/Document.tsx` inlines `src/App.css` via `?raw`
  so there is no render-blocking stylesheet request; routes are code-split by
  the TanStack plugin; `QueryClient` sets `staleTime: 30_000` so
  hydrated/flown data does not refetch on mount; `prefetch()` only starts
  queries and never blocks navigation; images carry `width`/`height` (and
  `loading="lazy"`/`decoding="async"` below the fold). Do not add webfonts,
  icon libraries, animation libraries, or heavy UI dependencies to "improve"
  this; the budget is the feature. The mobile floor is lower than the static
  fofoods floor (0.90) because the hydrated router + Query runtime ships more
  JS; measure before touching budgets and never loosen them without evidence.
- **Bun-only**: the audit scripts run with `bun` and must never spawn `node` /
  `npm` / `npx`; spawn Bun itself with `process.execPath`. Browser automation
  uses `playwright-core` against the system Chromium, not a downloaded browser.
- **Timing flake guard**: host CPU load can move Lighthouse's simulated TBT
  even with identical code. Keep reduced-motion CSS immediate, and re-run an
  audit once on a loaded host before treating a borderline TBT score as a
  regression.

## What to add with every change

| Change type                      | Required tests                                                                   |
| -------------------------------- | -------------------------------------------------------------------------------- |
| Bug fix                          | Failing test first (reproduction), kept as regression test                       |
| Copy/content change              | Update component/page tests for shape or expected strings                        |
| New route or renamed path        | Route/page test, `scripts/audit/routes.mjs`, audit a11y sweep                    |
| Server function / API route      | Contract test (authorization, validation, failure modes) + audit if user-visible |
| Session / auth / env change      | Boundary tests with independent helpers; update `AGENTS.md` and `.env.example`   |
| Query / single-flight change     | Loader + mutation contract tests (scope, recipe, report cap, failure downgrade)  |
| Component markup/CSS/head change | Component tests + `expectNoAxeViolations` + at least `bun run audit:a11y`        |
| Accessibility-sensitive change   | At least `bun run audit:a11y` and zero axe violations/checks                     |
| Performance change               | Full `bun run audit` before/after numbers in the change summary                  |

## Hard rules

- **Fix code, not tests.** Never weaken a test, budget, or audit to get green.
  If a test encodes wrong behaviour, prove why, fix code and test together, and
  note the reason in the change.
- **No network in unit tests.** Stub fetch. The only legitimate "network" is
  the audit's local server and browser.
- **No snapshot-the-world.** Assert the specific behaviour you changed.
- **Behaviour, not internals.** No asserting private state, module internals,
  or compiled output when public behaviour gives the same evidence.
- **One behaviour per test.** Name tests as behaviour ("login sets a signed,
  attribute-correct session cookie"), not as method names.
- **Extend, don't fork.** Add to the nearest existing suite rather than
  creating a parallel one; a new file is justified when it pins a distinct
  contract (as `session.test.ts` does).
- **Leave the suite fast.** `bun test` should stay a few seconds. The browser
  audit is the slow layer; keep its route list complete and its jobs lean.

## Framework sources of truth

Read these before writing tests or diagnosing failures — they change with the
framework, this file does not:

- `https://docs.solidjs.com/guides/testing.md`
- `node_modules/@solidjs/testing-library/README.md`
- `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`
- `node_modules/solid-js/CHEATSHEET.md`
- `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`
- `node_modules/@solidjs/vite-plugin/README.md`

## Gear reference

- `test-preload.ts` — Bun preload plugin: Solid JSX compiler + browser/server
  dev-build resolution + `virtual:solid-env/server` stub, returning transformed
  code to Bun as `ts`.
- `test-env-server-stub.ts` — live `process.env` proxy for server env in tests.
- `src/test/a11y.ts` — `expectNoAxeViolations` for component fixtures.
- `scripts/audit.mjs` + `scripts/audit/{chrome,routes,server,axe,lighthouse}.mjs`
  — the browser audit.
- `vite.config.ts` — Solid SSR start config, TanStack route plugin, API
  `fileRoutes`, diagnostics endpoint.
- `bunfig.toml` — formatter, linter, test preload.
- `audit-results/` — generated audit reports (gitignored).
