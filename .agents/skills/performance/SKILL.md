---
name: performance
description: Web performance engineering for this template — Core Web Vitals budgets (LCP, INP/TBT, CLS), the locked Lighthouse floors, CSS inlining, route code-splitting, hydration/Query staleTime, image and font policy, JS/CSS bundle budgets, and measuring with `bun run audit` + `bun run budget`. Use when changing CSS, images, routes, dependencies, SSR/data fetching, or when a page feels slow or a budget fails.
---

# Performance

The performance budget is a feature. The repo contract is in `AGENTS.md` ("Performance & diagnostics memo"). Measure before changing.

## Budgets (enforced)

- Mobile Lighthouse: performance ≥ 0.75; LCP ≤ 2.5s, TBT ≤ 1.5s, CLS ≤ 0.01.
- Desktop Lighthouse on `/` (or all routes with `AUDIT_DESKTOP=all`): performance ≥ 0.95; LCP ≤ 1.5s, TBT ≤ 300ms, CLS ≤ 0.01.
- Accessibility, best-practices, SEO: 1.0 on both.
- Bundle budget: `bun run budget` (see `scripts/budget.mjs`) limits total/per-file client JS, CSS, and largest asset. Keep it green; raise limits only with measured evidence.

Never loosen a budget to make a change pass. If a measurement is borderline, re-run once on a loaded host (TBT is simulated and host-sensitive) before calling it a regression.

## Invariants that keep the template fast — do not regress them

- `src/Document.tsx` inlines `src/App.css` via `?raw`; there is no render-blocking stylesheet request. Do not split the global CSS into a linked file without measuring.
- No webfonts, icon libraries, animation libraries, or new UI dependencies. Use system fonts, inline SVG (aria-hidden when decorative), and CSS/WAAPI first.
- Routes are code-split by the TanStack plugin (`autoCodeSplitting: true`); keep heavy code at route boundaries and lazy-load only below the fold.
- `QueryClient` uses `staleTime: 30_000` so hydrated/flown data does not refetch on mount. `prefetch()` starts queries without blocking navigation; server loaders never await.
- SSR streams through `<Loading>` boundaries. Don't add a top-level await/blocking fetch in `Document` or root layout.
- Images carry intrinsic `width`/`height` (no CLS), meaningful `alt`, and `loading="lazy"` + `decoding="async"` below the fold. The LCP image should not be lazy; preload it only when it is discovered late.
- Serve compressed responses in production (Cloudflare edge; the local audit fronts the Node server with a Bun brotli/gzip proxy to mirror it).
- Don't add runtime dependencies that push mobile performance lower. Prefer platform features.
- Keep reactive derivations narrow: name signals/memos/effects, put expensive derivations in `createMemo` with equality gates on primitives, keep `<For>` item identity, avoid wide fan-out. Use `@solidjs/diagnostics` `captureArtifact` to prove rerun budgets in tests. See `node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`.

## How to measure

```sh
bun run audit             # build + axe + Lighthouse (mobile all routes, desktop /)
bun run audit:lighthouse  # Lighthouse only
bun run budget            # client asset budgets (after build)
AUDIT_DESKTOP=all bun run audit
```

Reports: `audit-results/a11y.json`, `audit-results/lighthouse.json` (scores, vitals, failed audits, layout-shift selectors), `audit-results/budget.json`.

- LCP: find the LCP element in Lighthouse; optimize discovery (SSR HTML, preload), not just size.
- INP/TBT: long tasks from hydration or event handlers. Split code, defer non-critical work, keep handlers lean; audit measures click-to-paint on interactive flows.
- CLS: layout-shift selectors in the report; give media dimensions, reserve space for async UI, avoid inserting banners above content.
- Production build only: dev attribution adds overhead.

## Performance review checklist

1. What is the LCP element on `/` and on the heaviest route? Is it in the SSR HTML?
2. What JS loads on first paint? Any new dependency? Can it be platform code instead?
3. Any render-blocking CSS/font/script request added?
4. Any query refetch on mount, waterfall between loaders, or waterfall between boundaries?
5. Any image/iframe without dimensions, or lazy-loaded above the fold?
6. Run `bun run audit` and `bun run budget`; compare numbers before/after in the change summary.
7. For animation jank, use `animation-performance`; for layout jumps, use `layout-shift`.

## Related

`web-standards` (modern platform APIs, CWV patterns), `testing` (diagnostics budgets), `accessibility` (contrast/reduced motion), `animation-performance`.
