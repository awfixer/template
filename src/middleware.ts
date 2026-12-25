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

// Baseline security headers on every response. The CSP allows inline styles
// and scripts because src/Document.tsx inlines App.css and Solid's hydration
// script; move to a nonce (`event.nonce` → <style nonce>, <HydrationScript>)
// before tightening `script-src`. `frame-ancestors 'none'` + X-Frame-Options
// cover clickjacking; HSTS is ignored over plain http by browsers.
const SECURITY_HEADERS = {
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'cross-origin-opener-policy': 'same-origin',
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'content-security-policy': [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' 'unsafe-inline'",
    "connect-src 'self'",
    "manifest-src 'self'",
  ].join('; '),
};

function securityHeaders(): StartMiddleware {
  return async (_event, next) => {
    const response = await next();
    const headers = new Headers(response.headers);
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
      if (!headers.has(name)) headers.set(name, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}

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
  securityHeaders(),
  installScriptRoute(),
  createAPIHandler(routes),
] satisfies StartMiddleware[];
