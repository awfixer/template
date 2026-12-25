// Routes the audit covers. The template has a small fixed route tree, so the
// roster is declared here: every page route (the 404 probes and API checks
// are exercised by the interactive flow in axe.mjs). Add new routes here.
const CORE_ROUTES = ['/', '/users', '/users/1', '/users/2', '/users/3'];

function normalizePath(pathname) {
  if (pathname.length > 1) return pathname.replace(/\/+$/, '');
  return pathname;
}

export async function discoverRoutes(_baseUrl) {
  return CORE_ROUTES.map(normalizePath);
}
