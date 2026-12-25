/// <reference types="@solidjs/vite-plugin/virtual-modules" />
import solidHandler from 'virtual:solid-ssr-handler';

// Cloudflare Worker entrypoint: the Cloudflare Vite plugin bundles this with
// the SSR handler, server functions, API routes, sessions, and static client
// assets. The /install.ts route is handled by src/middleware.ts so it works
// in dev, the Node server, and the Worker alike.
export default {
  fetch(request: Request): Promise<Response> {
    return solidHandler.fetch(request);
  },
};
