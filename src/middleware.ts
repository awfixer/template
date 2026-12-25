// The server middleware chain (wired via `start.middleware` in
// vite.config.ts). Each function is `(event, next) => Response`: the request
// is `event.request`, and `next()` takes no arguments — assign
// `event.request` before calling it to hand a different request downstream.
// Per-request render inputs (`event.nonce`, `event.renderMode`) go on the
// event before `next()` too, since the page render runs inside it. The chain
// fronts every request the server dispatches — page renders, server function
// calls, and API routes alike — and runs inside the request-event scope, so
// getRequestEvent() and the session helpers work here exactly as in
// application code.
import type { StartMiddleware } from '@solidjs/vite-plugin';
import { createAPIHandler } from 'filesystem-routing/api';
import routes from 'virtual:file-routes';

import installScript from '../scripts/install.ts?raw';

const INSTALL_SCRIPT_HEADERS = {
  'content-type': 'text/plain; charset=utf-8',
  'cache-control': 'public, max-age=300',
  'content-disposition': 'inline; filename="install.ts"',
  'x-content-type-options': 'nosniff',
};

function installScriptRoute(): StartMiddleware {
  return (event, next) => {
    const url = new URL(event.request.url);
    if (url.pathname !== '/install.ts') return next();
    if (event.request.method !== 'GET' && event.request.method !== 'HEAD') {
      return new Response('Method Not Allowed', {
        status: 405,
        headers: { allow: 'GET, HEAD' },
      });
    }
    return new Response(
      event.request.method === 'HEAD' ? null : installScript,
      {
        headers: INSTALL_SCRIPT_HEADERS,
      },
    );
  };
}

// The install script route is served everywhere (dev, Node server, Worker)
// so `curl -fsSL https://template.acw.rest/install.ts | bun run -` works.
// createAPIHandler serves the GET/POST/... exports of the modules under
// src/api (mounted at /api — see the fileRoutes config in vite.config.ts)
// and passes everything else down the chain. It takes the request event
// directly and hands that same event to the handler (params written onto it).
export default [
  installScriptRoute(),
  createAPIHandler(routes),
] satisfies StartMiddleware[];
