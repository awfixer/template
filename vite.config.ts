import { routePathFromFile } from 'filesystem-routing';
import { fileRoutes } from 'filesystem-routing/vite';
import { tanstackRouter } from '@tanstack/router-plugin/vite';
import { cloudflare } from '@cloudflare/vite-plugin';
import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

import { cloudflareWorker } from './cloudflare.ts';

export default defineConfig(() => {
  const cloudflareBuild = process.env.CLOUDFLARE_BUILD === '1';
  return {
    // Turnkey streaming SSR under a third-party router: no index.html and no
    // entry files — the plugin generates the entries around src/App.tsx,
    // wrapped in src/Document.tsx. The default build emits client assets to
    // dist/client and the request handler/Node server to dist/server; the
    // Cloudflare build (CLOUDFLARE_BUILD=1) emits Build Output to
    // .cloudflare/output/v1 for `cf deploy --prebuilt`.
    plugins: [
      // Generates src/routeTree.gen.ts from src/routes; must be registered
      // before solid(). Each route's component compiles to a lazy chunk that
      // resolves at the read point during hydration (the router commits the
      // server's matches from Solid's hydration registry before rendering), so
      // no chunk-preload manifest from TanStack's start layer is needed.
      tanstackRouter({ target: 'solid', autoCodeSplitting: true }),
      solid({
        start: {
          middleware: './src/middleware.ts',
          // Per-request SSR preparation: builds this request's TanStack
          // router + Query cache and runs the loaders (see src/setup.tsx).
          // Ignored when `ssr` is false.
          serverRenderSetup: './src/setup.tsx',
          // Emit dist/server/node.js: a ready-to-run Node server (static
          // assets + the handler). Not needed in the Cloudflare Worker build.
          nodeServer: !cloudflareBuild,
          // Typed env is on by convention: ./env.ts is probed automatically.
          // (Set the top-level `env: false` option to opt out.)
        },
        // Set to false for a static shell + API server: pages render on the
        // client while server functions, sessions, and API routes keep working.
        ssr: true,
        // Dev-only: capture control at /__solid/diagnostics (see AGENTS.md).
        diagnostics: true,
        // The serverSetup module runs in the handler graph before any dispatch:
        // it registers the Query single-flight collector.
        serverFunctions: { serverSetup: './src/server-config.ts' },
      }),
      // Cloudflare build only: runs the SSR handler inside workerd locally and
      // bundles the Worker + static assets into Build Output
      // (`.cloudflare/output/v1`) for `cf deploy --prebuilt`; see cloudflare.ts
      // and src/worker.ts.
      ...(cloudflareBuild
        ? [
            cloudflare({
              viteEnvironment: { name: 'ssr' },
              config: (loaded) => ({
                ...loaded,
                worker: { ...loaded.worker, ...cloudflareWorker },
              }),
            }),
          ]
        : []),
      // API routes only — TanStack owns src/routes, so the file-system router
      // scans src/api instead and mounts every module under /api.
      fileRoutes({
        dir: 'src/api',
        httpMethods: true,
        toPath: (file) => '/api' + routePathFromFile(file),
      }),
    ],
    server: {
      port: 3000,
    },
    build: {
      target: 'esnext',
      assetsInlineLimit: 0,
    },
  };
});
