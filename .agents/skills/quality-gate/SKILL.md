---
name: quality-gate
description: The definition of done and release checklist for this template — exact commands (test, check, lint, fmt, build, audit, budget), how to read audit/budget reports, what each change type requires, documentation sync rules, and what must never be weakened. Use before claiming work is complete, opening a PR, or cutting a deploy.
---

# Quality gate

A change is done when the executable evidence says so — not when it compiles. This skill ties the template's other skills to the commands that prove quality.

## Baseline battery

Run from the repo root with Bun:

```sh
bun run test          # bun test: unit, component, boundary, installer
bun run check         # typecheck (Bun)
bun run lint          # lint (Bun)
bun run fmt --check   # formatting (or `bun run fmt` to fix)
bun run build         # Node server + Cloudflare Build Output
bun run budget        # client asset budgets (after build)
bun run audit:a11y    # build + axe / checks / mobile / focus / no-JS / links / headers
bun run audit         # + Lighthouse budgets and Web Vitals
```

- `bun run audit` needs a built server and `SESSION_SECRET` (Bun loads `.env`; tests can pass it inline). Chromium is found via `CHROME_PATH`/system; the Nix shell provides it.
- For UI/routing/head/CSS/theme/a11y changes: at minimum `bun run audit:a11y`; performance-related changes need full `bun run audit` with before/after numbers.
- For docs-only changes, all of the above except build/audit may still be expected if config was touched.
- If a tool genuinely cannot run (e.g. no Chromium), say so explicitly in the summary; do not claim it passed.

## Reading the reports

- `audit-results/a11y.json`: array of `{label, violations, checks}`. Zero failures required. Failure labels include route/state, mobile, focus, no-JS, links, headers, API, install.
- `audit-results/lighthouse.json`: scores + metrics (FCP, LCP, Speed Index, TBT, CLS, TTI) per route/formFactor, plus `failedAudits` and `layoutShifts` (selector + snippet) for debugging CLS.
- `audit-results/budget.json`: per-file sizes vs limits; `scripts/budget.mjs` fails on exceedance.
- Exit codes gate CI; do not ignore a non-zero audit exit.

## Change-type matrix

| Change                | Required proof                                                                |
| --------------------- | ----------------------------------------------------------------------------- |
| Bug fix               | Failing test first, kept; full test battery                                   |
| New route             | page test + route list in `scripts/audit/routes.mjs` + a11y audit             |
| Server function / API | contract test (auth/validation/errors) + audit if user-visible                |
| Session/auth/env      | boundary test with independent crypto; `.env.example` + AGENTS docs updated   |
| Query/single-flight   | loader + mutation contract tests (scope, recipes, 4KB cap, failure downgrade) |
| Validation/forms      | schema unit tests, unauthorized rejection test, component a11y                |
| Markup/CSS/head       | component tests + `expectNoAxeViolations` + `audit:a11y`                      |
| Performance           | full audit before/after; keep budgets green                                   |
| Dependency/tooling    | justify against Bun-native alternatives; budget stays green; docs updated     |
| Docs only             | `bun fmt --check`; ensure referenced paths/commands exist                     |

## Never

- Weaken or delete a test, audit, budget, or lint rule to go green. Fix the root cause.
- Add `any`/casts to silence types, `untrack` to silence reactivity diagnostics, or swallow errors to silence boundaries.
- Hand-edit generated files (`src/routeTree.gen.ts`, `solid-env.d.ts`, `dist/`, `.cloudflare/`) or commit `.env*`/audit results.
- Bypass the Bun-only guard.
- Edit inside the generated `<!-- BEGIN solid-2.0-primer -->` block in `AGENTS.md`.
- Claim done without running the relevant checks and reviewing `git diff`.

## Docs sync

Update the doc that owns an invariant in the same change: `AGENTS.md` (project shape, conventions, memos), `README.md` (user-facing usage/architecture), `docs/testing.md` (test mechanics/tunables), `docs/boundaries.md` (boundary workflow), `.env.example` (new secrets). Remove statements made stale by the change. Keep tests counts/route lists accurate.

## Review checklist before handing off

1. `git diff` reviewed — scope clean, no secrets, no unintended files.
2. Every changed behavior has a test or audit check; every bug has a regression test.
3. Diagnostics/axe/Lighthouse/budget results are green; numbers recorded for perf changes.
4. Docs updated; links and command names are real.
5. Summary states what was run, what passed, and anything that could not run.

## Related

`testing`, `accessibility`, `performance`, `seo`, `security`, `bun`, `deploy`; `docs/testing.md`, `docs/boundaries.md`.
