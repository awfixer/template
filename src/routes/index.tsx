import { useMutation, useQuery } from '@tanstack/solid-query';
import { createFileRoute } from '@tanstack/solid-router';
import { For, Show } from 'solid-js';

import Counter from '../components/Counter';
import { currentUserQuery, prefetch, usersQuery } from '../lib/queries';
import { login, logout } from '../lib/users';
import logo from '../logo.svg';

// The loader as a prefetch hint: it *starts* these queries as navigation
// begins (and on link hover, via the router's intent preloading) without
// blocking on them — components pick the data up at the read point. It
// doubles as the page's single-flight manifest: after a mutation, the
// server reruns it to put the refreshed data on the action response itself.
// (`prefetch` is hydration-boot aware — see src/lib/queries.ts.)
export const Route = createFileRoute('/')({
  loader: ({ context }) => {
    prefetch(context.queryClient, usersQuery());
  },
  head: () => ({
    meta: [
      { title: 'Home - Solid App' },
      {
        name: 'description',
        content:
          'Solid 2 + TanStack fullstack Bun template, audited and built for Cloudflare Workers.',
      },
    ],
  }),
  component: Home,
});

function Home() {
  // Query reads over server functions: on the server these suspend the
  // surrounding boundary until the data lands; on the client they are cache
  // hits (hydrated, prefetched, or refreshed by a mutation's single flight).
  const me = useQuery(currentUserQuery);
  const users = useQuery(usersQuery);

  // Mutations are Solid server functions wrapped in TanStack's useMutation
  // — no onSuccess invalidation, because the single-flight response already
  // refreshed the cache by the time `mutate` settles (see src/App.tsx). The
  // arrows matter: mutationFn is called with (variables, context), and a
  // server function forwards every argument into the RPC.
  const loginAction = useMutation(() => ({
    mutationFn: (id: string) => login(id),
  }));
  const logoutAction = useMutation(() => ({ mutationFn: () => logout() }));

  return (
    <main>
      <img src={logo} class="logo" alt="Solid logo" width="201" height="187" />
      <h1>Solid 2 + TanStack template</h1>
      <p class="lede">
        Fullstack Bun template with streaming SSR, single-flight mutations,
        signed-cookie sessions, typed env, browser audits, and Cloudflare Worker
        deployment.
      </p>

      <section class="install-panel" aria-labelledby="install-heading">
        <h2 id="install-heading">Install this template</h2>
        <pre>
          <code>
            {'curl -fsSL https://template.acw.rest/install.ts | bun run -'}
          </code>
        </pre>
        <p>
          The raw installer script is served at{' '}
          <code>https://template.acw.rest/install.ts</code> (
          <a href="/install.ts">download install.ts</a>). It prompts for a
          project name, copies the template, generates <code>.env</code> with a
          fresh <code>SESSION_SECRET</code>, installs dependencies, and creates
          the initial commit.
        </p>
      </section>

      <section class="cloudflare-note" aria-labelledby="cloudflare-heading">
        <h2 id="cloudflare-heading">Built for Cloudflare Workers</h2>
        <p>
          This site is itself deployed on Cloudflare Workers at{' '}
          <code>template.acw.rest</code>. The template ships{' '}
          <code>cloudflare.ts</code>, <code>src/worker.ts</code>, and{' '}
          <code>@cloudflare/vite-plugin</code> Build Output:{' '}
          <code>bun run deploy</code> builds with Bun and publishes the Worker
          with <code>cf deploy --prebuilt</code>, attaching a Cloudflare Custom
          Domain. Cloudflare DNS creates the <code>template.acw.rest</code>{' '}
          record and certificate automatically.
        </p>
      </section>

      <Counter />
      <p>
        Edit <code>src/routes/index.tsx</code> and save to reload.
      </p>
      {/* The session pillar: forms driving mutations through `mutate` — the
          RPC response carries the refreshed queries (single flight), so the
          UI below flips with no invalidation call. */}
      <Show
        when={me.data}
        fallback={
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const id = new FormData(event.currentTarget).get('id');
              loginAction.mutate(String(id));
            }}
          >
            <label for="user-id">Sign in as</label>{' '}
            <select id="user-id" name="id">
              <For each={users.data}>
                {(user) => <option value={user.id}>{user.name}</option>}
              </For>
            </select>{' '}
            <button type="submit" disabled={loginAction.isPending}>
              Sign in
            </button>
            {loginAction.error && (
              <p role="alert">{loginAction.error.message}</p>
            )}
          </form>
        }
      >
        {(user) => (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              logoutAction.mutate();
            }}
          >
            Signed in as {user().name}.{' '}
            <button type="submit" disabled={logoutAction.isPending}>
              Sign out
            </button>
          </form>
        )}
      </Show>
      <a
        href="https://v2.solidjs.com/"
        target="_blank"
        rel="noopener noreferrer"
      >
        Learn Solid
      </a>
    </main>
  );
}
