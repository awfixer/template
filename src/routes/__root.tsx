import {
  HeadContent,
  Outlet,
  createRootRouteWithContext,
} from '@tanstack/solid-router';

import type { RouterContext } from '../router';

// The root route: the site-wide layout every route renders inside, plus the
// not-found boundary. There is no site chrome (no nav) — pages own their
// layout. <HeadContent /> renders whatever the matched routes declare in
// their `head` options (titles here).
export const Route = createRootRouteWithContext<RouterContext>()({
  head: () => ({ meta: [{ title: 'Solid App' }] }),
  component: () => (
    <>
      <HeadContent />
      <Outlet />
    </>
  ),
  notFoundComponent: () => (
    <main class="page-inner">
      <h1>nothing here</h1>
      <p>
        That path does not exist. <a href="/">Back to the template</a>.
      </p>
    </main>
  ),
});
