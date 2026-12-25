---
name: testing
description: Test-driven development and the full testing ladder for this template — Bun tests, Solid component tests with diagnostics and axe, server boundary tests against the real request-event cycle, contract tests for single-flight/session/env/API, and the browser audit (axe + Lighthouse). Use when writing or fixing tests, adding a route/server function/API/mutation, or deciding which layer should prove a change.
---

# Testing

The repo contract lives in `docs/testing.md`; `AGENTS.md` "Testing memo" is the short version. Read both before changing test setup. This skill is the working recipe.

## The enforcement ladder

Run the cheapest layer that can catch the change; run the full battery before claiming done.

| Layer              | Command                                | Catches                                                      |
| ------------------ | -------------------------------------- | ------------------------------------------------------------ |
| Typecheck          | `bun run check`                        | wrong shapes, broken virtual module types                    |
| Lint               | `bun run lint`                         | footguns, style drift                                        |
| Unit / component   | `bun test`                             | DOM behaviour, reactive budgets, pure contracts              |
| A11y fixtures      | inside `bun test` (`src/test/a11y.ts`) | component-level axe violations                               |
| Format             | `bun run fmt` (`--check` in CI)        | formatting drift                                             |
| Browser a11y audit | `bun run audit:a11y`                   | real contrast, focus, mobile, links, headers, runtime errors |
| Full audit         | `bun run audit`                        | the above + Lighthouse budgets and Web Vitals                |
| Bundle budget      | `bun run budget`                       | JS/CSS/asset size regressions                                |

The audit floor is part of the spec: accessibility, best-practices, SEO = 1.0; mobile performance ≥ 0.75 (LCP ≤ 2.5s, TBT ≤ 1.5s, CLS ≤ 0.01); desktop performance on `/` ≥ 0.95. Never loosen a budget to get green.

## Rules

- Import from `bun:test`. There is no Vitest, Jest, jest-dom, Testing Library pack beyond `@solidjs/testing-library`, or coverage tooling.
- Test behavior, not internals. Name tests as behavior ("login sets a signed, attribute-correct session cookie").
- Bug fix → failing test first, kept as the regression guard.
- New behavior → test in the same change.
- No network in unit tests; stub `fetch`.
- No snapshot-the-world; assert the specific behavior.
- Extend the nearest suite instead of creating a parallel one.

## Where tests go

- **Components** — `src/components/*.test.tsx`. First line `// @vitest-environment jsdom` (Bun's marker, not a Vitest dependency). `cleanup()` in `afterEach`. Read the CSS/theme tokens and `src/test/a11y.ts`; add `expectNoAxeViolations(container)` for markup with interactive structure. Use Solid diagnostics to pin reactivity:
  ```tsx
  const { artifact } = await captureArtifact(
    () => {
      const { getByRole } = render(() => <Counter />);
      fireEvent.click(getByRole('button'));
      flush();
    },
    { scenario: 'counter-click' },
  );
  expectNoDiagnostics(artifact);
  expectRerunBudget(artifact, 1);
  ```
  Name signals/memos/effects with `{ name }` so attribution stays readable. `flush()` applies Solid's batched DOM updates synchronously; it does not await async work.
- **Server boundaries** — `src/server/*.test.ts`. Drive the real runtime cycle from `@solidjs/web`: `createRequestEvent` → `provideRequestEvent` → `commitEventResponse`, carrying `Set-Cookie` into the next request. Set env before importing modules that read it at init, and reload with `vi.resetModules()`. Pin cookie signature/expiry/rotation with an **independent** implementation (`node:crypto` HMAC over the documented payload), not only the production helper.
- **Pure contracts** — `src/lib/*.test.ts`. `src/lib/flight.ts` is the highest-risk custom code: report encoding, 4KB whole-report drop, malformed header → full collection, skip only when declared + held, recipe shape filtering, version-skew downgrade, per-client gate isolation. Test it without a browser.
- **Server functions** — `src/lib/*.test.ts` or route tests. Exercise authorization rejection (signed-out `renameUser`, unknown `login`), validation, and the `reload({ revalidate })` declaration. Call the plain async function inside a provided request event when it touches the session.
- **API routes** — `src/api/*.test.ts`. Call the exported `GET`/`POST` handler with a `Request`; assert status, headers, JSON shape, and failure modes. The audit's `/api/users` check is only a smoke test.
- **Env schema** — `env.test.ts` or beside the consumer. Missing/invalid `SESSION_SECRET` fails closed at module init; rotation list parsing; client vars cannot carry secrets.
- **Middleware** — `/install.ts` method/headers/fallthrough is covered in the browser audit; add a unit test when its logic grows.
- **Installer** — `scripts/install.test.ts` pins helper behavior. Run the generated project's `bun install --frozen-lockfile && bun run build` smoke check when touching files the installer rewrites.
- **Browser audit** — `scripts/audit/*.mjs` is the source of truth for layout, contrast, keyboard focus, mobile/reflow, links, headers, runtime errors, and performance. Extend it for anything jsdom cannot see.

## Writing the browser audit tests

`scripts/audit/routes.mjs` owns the route list; add every page route there. `scripts/audit/axe.mjs` runs axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, `best-practice`) plus custom checks and interactive flows (sign-in/sign-out, signed-in rename, 404, mobile pass, focus pass, no-JS pass, links/SEO, security headers, `/api/users`, `/install.ts`). It must fail on runtime `console.error`/`pageerror`, horizontal overflow at desktop and mobile widths, missing title/description, wrong `lang`, not exactly one visible `h1`/`main`, missing `alt`, duplicate ids, broken internal links, missing security headers. Reports land in gitignored `audit-results/`.

Lighthouse lives in `scripts/audit/lighthouse.mjs`; keep category floors at 1 for a11y/best-practices/SEO and do not add runtime dependencies that push performance lower.

## What to add with every change

| Change                  | Required tests                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------ |
| Bug fix                 | failing test first, kept                                                             |
| Copy/content            | update page/component tests for shape or strings                                     |
| New/renamed route       | page test + `scripts/audit/routes.mjs` + a11y audit                                  |
| Server function / API   | contract test (auth, validation, failure modes) + audit if user-visible              |
| Session/auth/env        | boundary test with independent implementation; update `.env.example` and `AGENTS.md` |
| Query/single-flight     | loader + mutation contract tests (scope, recipe, cap, failure downgrade)             |
| Markup/CSS/head         | component tests + `expectNoAxeViolations` + `bun run audit:a11y`                     |
| Accessibility-sensitive | `bun run audit:a11y`, zero violations/checks                                         |
| Performance             | full `bun run audit` before/after numbers                                            |

## References

- `references/tests.md` and `references/mocking.md` — the original TDD field guide (what makes a test worth keeping, mocking boundaries).
- `docs/testing.md` — expanded repo manual (TDD loop, Bun preload mechanics, audit tunables).
- `docs/boundaries.md` — boundary contract-test templates.
- `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md` — captureArtifact evidence loop.
- `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` — every diagnostic code and its fix.

## Hard rules

- Never skip, weaken, or delete a failing test/audit/check; fix the root cause.
- A bracketed diagnostic code is a defect; never suppress it with `untrack` or by swallowing errors.
- Keep `bun test` in seconds; the browser audit is the slow layer.
