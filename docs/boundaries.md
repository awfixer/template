# Boundaries guide (for agents)

A boundary is any seam where one service, process, or trust domain hands data
to another. Almost every production incident class an app like this can have —
auth bypass, silent data loss, replay, 500 cascades, budget regressions — is a
boundary failure, not an algorithm failure. "Optimizing a boundary" means
making the seam correct, reliable, and fast — in that order.

## Boundary inventory (template defaults)

Every boundary has a contract mechanism, the files on both sides, and (when it
exists) a pinning test. When you touch one, update the pinning tests on both
sides in the same commit, or add them if missing. Replace this table with the
real inventory as a project grows.

| Boundary                      | Contract                                                                                                     | Producer                                               | Consumer                                                   | Pinning tests                                                                          |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ | ---------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Client ↔ server functions     | `'use server'` RPC, typed args, serialized result                                                            | `src/lib/users.ts`                                     | Solid server-function handler + compiled client transport  | request tests / audit interactive flows                                                |
| Client ↔ API routes           | Uppercase HTTP method exports under `/api`, JSON responses                                                   | `src/api/users.ts`                                     | `createAPIHandler` in `src/middleware.ts`                  | API handler test or audit `/api/users` check                                           |
| Client ↔ server single-flight | `X-Single-Flight` / `X-Revalidate` + `X-Query-Flight` JSON report ≤ 4KB                                      | `src/lib/flight.ts`, `src/server-config.ts`, loaders   | `@tanstack/solid-query` flight source + client sweep       | flight unit tests + signed-in rename interactive audit                                 |
| Browser ↔ session cookie      | Signed HMAC cookie (`session=<value>.<sig>`, HttpOnly, Secure, SameSite=Lax, 7-day Max-Age, server-side exp) | `src/server/session.ts` (`setSession`, `clearSession`) | `getSession` reading request cookie on the next request    | `src/server/session.test.ts` (attributes, round-trip, tamper, expiry, rotation, clear) |
| App ↔ env                     | Valibot Standard Schema; server vars read at boot, `VITE_` client vars baked                                 | `env.ts` + `virtual:solid-env/*`                       | every server/client module via the virtual env modules     | build-time validation + `session.test.ts` missing-secret failure                       |
| Request ↔ response event      | `event.request` in; `event.response` status/headers stub folded out                                          | `@solidjs/web` `createRequestEvent`                    | route setup, middleware, server functions, session helpers | session request-cycle tests                                                            |
| Server-only boundary          | `server-only` marker + `virtual:solid-env/server` import                                                     | `src/server/db.ts`, server modules                     | build-time failure if imported into client graph           | build + typecheck                                                                      |

Secrets never cross a boundary in URLs, logs, or error messages — signed
envelopes and cookies carry _proof_, never the secret itself. Session cookies
are signed, not encrypted: payloads are client-readable, so never put secrets
in them.

## The workflow for touching a boundary

1. **Find both ends.** Grep for the header name, cookie name, function id, or
   env key — the producer and consumer always name each other in comments.
2. **Find the pinning test.** If it exists, run it first and watch it pass. If
   it does not exist, write it first — and if the contract is currently
   broken, the test fails immediately, which is the cheapest possible
   discovery.
3. **Write the contract test with an independent implementation**
   (`node:crypto` directly, never the production helper). Assert the canonical
   string, headers, exact bytes/attributes, and the failure modes:
   unconfigured → fail closed, stale timestamp, tampered body, expired cookie,
   error mapping.
4. **Change both ends in one commit.** A one-sided change is how envelopes
   rot. If there is a client/server split, run both suites and the audit.
5. **Note the deploy coupling.** Some pairs must deploy together (e.g.
   session cookie format and session reader, flight report shape and
   collector). Say so in the commit, in `AGENTS.md`, and order deploys so the
   receiver tolerates both formats during the window, or ship the receiver
   first.
6. **Update the docs.** The inventory above, `AGENTS.md`, and any
   `.env.example` lines for new secrets.

## The three optimization lenses

### Correctness (do this first)

- Validate at the trust edge. External payloads and cross-service/request
  payloads get validated before use — `env.ts` (valibot), defensive parsing in
  `planFlightCollection` (`src/lib/flight.ts`), session data checks, and
  authorization inside server functions (`renameUser` checks the signed-in
  user; the UI hiding a form is cosmetic).
- Fail closed. Every auth-adjacent boundary returns 401/403/503 on missing or
  invalid credentials, never opens. Unconfigured optional services return a
  friendly setup state instead of throwing.
- Make replay expensive: signed cookies with server-side expiry, timestamp
  windows + body hashes on HMAC envelopes, and idempotency keys on every send.

### Reliability

- Every outbound call carries a timeout; a stalled backend must not hang SSR
  or an action. Server-function calls and loaders should surface errors to
  the nearest `<Errored>` boundary or `role="alert"` state.
- Sends are idempotent by key, and retries re-run the same workflow instead of
  creating duplicates.
- Errors at boundaries are caught, logged, and mapped to user-facing states;
  they never leak secrets, headers, or raw bodies. Flight report parsing
  degrades safely: malformed reports are treated as no report, oversized
  reports are dropped whole (never truncated) and fall back to the client
  sweep.

### Performance (measure before touching)

- Measure first: `bun run audit` numbers and the dev-server diagnostics
  endpoint (`POST /__solid/diagnostics`). A boundary optimization without a
  before-number is a guess.
- Kill waterfalls by starting independent reads together and by splitting code
  at the first-page/non-first-page boundary. Route loaders stay non-blocking
  prefetch hints (`prefetch()` starts queries; components suspend at the read
  point).
- Cache at the seam with a TTL that matches the truth's half-life
  (`staleTime: 30_000` for hydrated/flown data) and single-flight concurrent
  identical reads. Consume the server's hydration stream progressively, not
  through a client boot pass.
- Convert every measured win into a budget: a Lighthouse threshold or a
  diagnostics-budget assertion in the nearest test. Wins without budgets
  silently regress.

## A boundary without a pinning test is a boundary that will drift

When adding a new seam, add its row to the inventory above, write the test on
both ends (or the single boundary pair), and keep the docs in step. If a seam
is intentionally a gap, list it under "Standing gaps" in the project's
`AGENTS.md` so the next agent knows it is unguarded.
