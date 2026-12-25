---
name: security
description: Security engineering for this template's boundaries — server functions and API auth, signed sessions and rotation, CSRF/origin checks, rate limiting, input validation at trust edges, security headers/CSP, secret hygiene and server-only imports, dependency and bundle scanning, and independent boundary tests. Use when touching auth, sessions, server functions, API routes, middleware, headers, env, or anything crossing a trust boundary.
---

# Security

Every real incident class in a site like this is a boundary failure: auth bypass, silent data loss, replay, 500 cascades, secret leakage. `docs/boundaries.md` is the boundary playbook; `AGENTS.md` "Boundaries memo" is the contract. Optimize boundaries for correctness, reliability, then speed.

## Trust-edge checklist

- **Validate at the edge.** Parse external/cross-request payloads with valibot (or schema) before use; never trust `X-Query-Flight` or client args. Fail closed: missing/invalid credentials → 401/403/503, never open. Server functions must re-check authorization themselves — hiding UI is cosmetic.
- **Sessions.** `src/server/session.ts` uses signed (not encrypted) cookies via `@remix-run/cookie`; never put secrets in the payload. Cookie is `httpOnly`, `secure`, `sameSite: 'Lax'`, `maxAge` driven AND expiry enforced server-side. `SESSION_SECRET` is comma-separated newest-first; first signs, all verify. Rotation drops old sessions when the old secret is removed. Missing/short `SESSION_SECRET` fails at boot (`env.ts` + module init).
- **CSRF / origin.** State-changing server functions and API routes should verify `Origin`/`Sec-Fetch-Site` against the request host (or use a double-submit token) before applying the mutation. `SameSite=Lax` is defense in depth, not a substitute. Add a test that cross-origin POST is rejected.
- **Rate limiting.** Login, password reset, verification, rename, and any paid/side-effecting endpoint need per-IP + per-account limits. The demo login function currently trusts a user id — replace it with real credential/passkey/IdP verification before real use; never ship demo auth.
- **Idempotency and replay.** Mutations carry idempotency keys or are naturally idempotent; signed webhooks/envelopes get timestamp windows + body hashes. Every outbound call has a timeout.
- **Errors.** Catch, log structured details server-side, return a generic user-facing message; never leak stack traces, headers, raw bodies, or secrets. Never put secrets in URLs/logs.
- **Server-only modules.** `src/server/db.ts` imports `'server-only'`; server env comes from `virtual:solid-env/server` and fails the build if pulled into client code. Never import `src/server/*` or `src/lib/users.ts` server side into client graphs; check `dist/client` for secret strings in CI.
- **Headers.** `src/middleware.ts` adds security headers to every response: `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options: DENY`/`frame-ancestors 'none'`, `Cross-Origin-Opener-Policy`, HSTS in production, and a CSP. Inline styles/hydration scripts need a nonce or hash: thread `event.nonce` into `Document.tsx` when enabling strict CSP, and test that pages still hydrate. Prefer CSP report-only rollout, then enforce.
- **Caching.** Never cache authenticated responses publicly. Set `Cache-Control: private, no-store` on session-bearing responses and uploads.

## Sessions and cookies (current implementation facts)

- Signed HMAC-SHA256; payload is `JSON.stringify({ data, exp })` inside the cookie value, MAC covers the value; expiry is enforced in `getSession()` using `Date.now() < exp * 1000`.
- `setSession` replaces the whole payload by appending `set-cookie` to the response stub; `clearSession` sets `maxAge: 0`.
- Tests: `src/server/session.test.ts` pins attributes, round-trip, tamper/foreign/absent rejection, expiry with fake timers, rotation, missing-secret boot failure, outside-scope errors. Add an independent HMAC verification test (using `node:crypto`) so the test doesn't only exercise the production helper.

## Headers/audit gate

`scripts/audit/axe.mjs` checks security headers on `/`, `/api/users`, and `/install.ts`. Keep it in sync with the middleware. `bun run budget` + CI should also scan `dist/client` for the literal `SESSION_SECRET` and `server-only` leakage.

## Dependencies

- No new runtime dependency without review; Bun already covers most needs. `bun audit` or `bun pm` checks can be run in CI if network policy allows.
- Never bypass the Bun-only guard with alternate package managers.

## Boundary tests

Test each boundary with an independent implementation (e.g. `node:crypto` directly) asserting canonical string, headers, exact bytes, and failure modes: unconfigured → fail closed, stale timestamp, tampered body, error mapping. Add a failing test first for every security bug.

## Related

`testing`, `forms` (validation UX), `data` (persistence safety), `web-standards` (security patterns like sanitization, passkeys), `principles/references/boundary-discipline.md`.
