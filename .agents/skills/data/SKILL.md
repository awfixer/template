---
name: data
description: Data modeling and persistence — choosing types and schemas, a replaceable storage seam (in-memory / bun:sqlite / Cloudflare D1), migrations and seeds, transactions and idempotent writes, server-only data modules, and contract tests against every adapter. Use when adding a table/model, changing `src/server/db.ts`, writing queries, or moving off the in-memory demo store.
---

# Data and persistence

`src/server/db.ts` is the only place that knows the store. Today it is an in-memory `Map` seeded with three users — it resets on restart and is not safe across Cloudflare Worker isolates. Keep the seam so swapping it for SQLite/D1/Postgres is one-file work.

## Model first

- Choose types before queries: ids as branded/opaque strings, dates as ISO strings or `Date` consistently, nullable fields explicit. Let the type system make illegal states unrepresentable (`typescript`).
- Keep domain shape assumptions in one module; when the same branching shape appears across files, extract a model. Model boundaries live in `src/server/*` and are imported by server functions only.
- `src/server/db.ts` imports `'server-only'`. Never import it from client-reachable code; the build should fail if it leaks.
- Validate everything crossing the boundary before it touches storage (`forms`/`security`).

## Storage seam

Shape the module around operations, not the store:

```ts
export interface UserStore {
  list(): Promise<User[]>;
  find(id: string): Promise<User | undefined>;
  update(id: string, patch: Partial<User>): Promise<User | undefined>;
  login(...): Promise<...>;
  close?(): Promise<void>;
}
```

- Provide `createMemoryStore(seed?)` for tests and `createSqliteStore(path)` (`bun:sqlite`) for real local persistence; on Cloudflare Workers use D1 or KV/Durable Objects behind the same interface. Select via env in one factory; never branch on env inside route code.
- Keep reads async in the interface even if memory is sync, so adapters can change without touching callers.
- Writes that touch multiple rows use a transaction; reads that need consistency use one transaction/snapshot.

## Migrations and seeds

- Numbered SQL migrations in `migrations/` with an idempotent runner (`CREATE TABLE IF NOT EXISTS`, `schema_migrations` table). Never edit an applied migration; add a new one.
- Seed/factory functions live beside tests, not in production paths; deterministic ids/values keep tests stable.
- Write a test that applies all migrations from empty and checks the schema/constraints (unique, not null, foreign keys with `ON DELETE` behavior).

## Query rules

- Avoid N+1: batch `WHERE id IN (...)` or joins; paginate lists with stable ordering (`ORDER BY created_at, id`).
- Parameterize every value; never interpolate SQL strings.
- Handle "not found" explicitly and consistently (undefined vs thrown), and never leak raw database errors to clients.
- Make writes idempotent where retries are possible (upsert on id, idempotency key on mutations); timestamps come from one clock helper for testability.

## Contract tests

Run the same behavior suite against every adapter (`memory` in unit tests, `sqlite` when available), asserting list/find/update, missing ids, duplicate/conflict behavior, transaction rollback, and migration-from-empty. Tests stay in Bun (`bun:sqlite` is built in — no dependency).

## Cloudflare note

Workers have no filesystem and `bun:sqlite` is not available inside workerd; the Cloudflare path must use D1/KV/Durable Objects. Until a real adapter exists, document that persistence is demo-only and do not deploy it as if data were durable.

## Related

`security` (input/auth at the boundary), `forms` (validation), `testing` (adapter contract tests), `bun` (tooling), `web-standards` (only when relevant).
