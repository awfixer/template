---
name: solid
description: Solid 2 + TanStack Router/Query patterns used by this template — signals/memos/effects/stores, For/Show/Loading, SSR request setup, single-flight mutations, server functions, typed env, and the repo's reactivity/diagnostics workflow. Use when writing or reviewing components, routes, queries, mutations, or anything reactive in src/.
---

# Solid 2 in this template

Solid is not React, and 2.0 is not 1.x. Read `node_modules/solid-js/CHEATSHEET.md` and the primer block in `AGENTS.md` before inventing patterns. The three rules:

1. **Props are read, not destructured.** `function C(props) { return <p>{props.name}</p> }`; pass values, not accessors.
2. **`createEffect` takes compute then apply.** `createEffect(() => count(), (v) => { el.title = v; })`.
3. **Stores are written through the draft.** `setStore(s => { s.user.name = 'B'; })`.

## Solid 2 specifics that bite

| Don't (1.x/React)                   | Do (2.0)                                                 |
| ----------------------------------- | -------------------------------------------------------- |
| `createStore` from `solid-js/store` | `import { createStore } from 'solid-js'`                 |
| `render` from `solid-js/web`        | `render` from `@solidjs/web`                             |
| `onMount(fn)`                       | `onSettled(() => { setup(); return cleanup; })`          |
| `createEffect(on(dep, fn))`         | `createEffect(() => dep(), v => fn(v))`                  |
| `createResource` + `d.loading`      | `createMemo` under `<Loading>` / `isPending` / `Errored` |
| `<Suspense>` / `<ErrorBoundary>`    | `<Loading>` / `<Errored fallback={(err, reset) => ...}>` |
| `<Index each>`                      | `<For each={xs} keyed={false}>`                          |
| `batch(fn)`                         | not needed (microtask batching); `flush()` applies now   |
| `classList={{ a: x() }}`            | `class={{ a: x() }}` or `class={['base', { a: x() }]}`   |
| `use:dir` / `attr:` / `on:`         | `ref={dir(x)}` / plain attributes / `onClick`            |

- Reads lag writes: `setX(1); x()` returns the old value until the microtask or `flush()`.
- No writes inside a memo, effect compute, or component body (dev throws). Write from handlers, `onSettled`, or actions.
- No reactive reads at the top of a component body; read in JSX, a memo, an effect compute, or pass an accessor.
- `<For>` gives a raw item and index accessor by default; `keyed={false}` gives an item accessor + plain number. `<Repeat>` gives `i` number.
- `onClick={cond() ? a : b}` binds once; decide inside a stable handler.

## Data layer (this repo)

- Reads: `src/lib/queries.ts` declares every query once with `queryOptions` wrapping a `'use server'` function from `src/lib/users.ts`. Loaders call `prefetch(context.queryClient, query)` (fire-and-forget; never await). Components read with `useQuery(() => queryOptions(...))`.
- SSR: `src/setup.tsx` builds a fresh router + QueryClient per request, awaits `router.load()`, folds redirects/status, renders `<QueryClientProvider><RouterProvider /></QueryClientProvider>`.
- Client boot: `src/App.tsx` creates the QueryClient, configures `flightReporter`, creates the router. Hydration is router creation.
- Single-flight: `src/server-config.ts` registers the `sq` flight source; `src/lib/flight.ts` encodes the client report into `X-Query-Flight` (ASCII-escaped, ≤4KB whole or dropped), `planFlightCollection` decides skip/recipes from the mutation's `reload({ revalidate: key })`, and `setFlightGate` lets `prefetch` skip data the client holds. Unknown recipes/oversized reports degrade to the client-side query sweep. Loaders are prefetch hints — keep them that way.
- Mutations: `useMutation(() => ({ mutationFn: ... }))`; call `reload({ revalidate: key })` in the server function; update from the single-flight response — no `invalidateQueries`.
- Server functions: `'use server'`; reads use `GET(...)` so they skip the flight header and stay cacheable. Auth checks are inside the server function; hiding UI is cosmetic. `src/api/*` is the filesystem-routed API (`createAPIHandler` in middleware), separate from TanStack routes.
- Env: `env.ts` valibot schemas; server vars via `virtual:solid-env/server` (never import into client graphs), `VITE_` client vars baked at build.

## Reactivity quality

- Name scopes (`createSignal(0, { name })`, `createMemo(fn, { name })`), derive shared values in memos with equality gates on primitives, keep `<For>` identity (pass store objects, not `map` copies), avoid one selected-id signal read by every row (use projection/store map).
- Start independent async reads together; avoid serialized waterfalls.
- Treat diagnostic codes as defects: `UNTRACKED_READ_AFTER_AWAIT`, `PENDING_ASYNC_UNTRACKED_READ`, `STRICT_READ_UNTRACKED`, `REACTIVE_WRITE_IN_OWNED_SCOPE`, `HUGE_FAN_OUT`, `UNSTABLE_LIST_IDENTITY`, `UNSTABLE_MEMO_OUTPUT`, `SSR_BOUNDARY_WATERFALL`, etc. Look up each in `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`; fix causes, never suppress.
- Evidence in tests: `captureArtifact` + `expectNoDiagnostics` + `expectRerunBudget` (see `src/components/Counter.test.tsx`).

## Routing & head

- `src/routes/*` is TanStack Router (`createFileRoute`), `src/routeTree.gen.ts` generated — never edit. Each route exports `head()` meta and a component; root layout in `__root.tsx`, HTML shell in `src/Document.tsx` (inlines `App.css`, `HydrationScript`, dark `color-scheme`).
- API under `src/api` is mounted at `/api` by `fileRoutes` in `vite.config.ts`; middleware chain in `src/middleware.ts` (`installScriptRoute`, `securityHeaders`, `createAPIHandler`). Per-request render inputs (`event.nonce`) go on the event before `next()`.

## Related

`testing`, `typescript`, `performance`, `web-standards`; `AGENTS.md` project shape; `node_modules/@solidjs/vite-plugin/README.md`; `node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md`.
