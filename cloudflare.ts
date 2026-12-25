import { bindings } from 'cf/config';

// Cloudflare Worker configuration for the template site.
//
// @cloudflare/vite-plugin cannot load `cloudflare.config.ts` under Bun today
// (see @cloudflare/config), so the typed Worker config lives here as a plain
// module and vite.config.ts passes it to the plugin. `bunx --bun vite build`
// records it in Cloudflare Build Output at `.cloudflare/output/v1`, which is
// what `cf deploy --prebuilt` uploads (including `domains` and secret
// bindings). Change `domains` to your own Cloudflare Custom Domain(s); with
// `domains: []` no custom domain is attached. Cloudflare creates the proxied
// DNS record and certificate for each listed Custom Domain automatically.
export const cloudflareWorker = {
  name: 'solid-fullstack-tanstack-template',
  entrypoint: 'src/worker.ts',
  compatibilityDate: '2026-12-16',
  domains: ['template.acw.rest'],
  workersDev: false,
  // Every server variable read by env.ts must be a binding on the Worker.
  // Secret values are supplied at deploy time (`--secrets-file` or
  // `cf workers secrets update`) and from `.env` / `.dev.vars` locally.
  env: {
    SESSION_SECRET: bindings.secret(),
  },
};
