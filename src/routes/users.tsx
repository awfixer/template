import { useMutation, useQuery } from '@tanstack/solid-query';
import { Link, Outlet, createFileRoute } from '@tanstack/solid-router';
import { For, Loading, Show } from 'solid-js';

import { currentUserQuery, prefetch, usersQuery } from '../lib/queries';
import { login, logout } from '../lib/users';

// A layout route: TanStack's flat convention nests users.$id.tsx inside
// this component's <Outlet /> because their filenames share the `users`
// prefix.
export const Route = createFileRoute('/users')({
  loader: ({ context }) => prefetch(context.queryClient, usersQuery()),
  head: () => ({
    meta: [
      { title: 'Users - Solid App' },
      {
        name: 'description',
        content: 'The example user directory backed by server functions.',
      },
    ],
  }),
  component: UsersLayout,
});

function SessionForm() {
  const me = useQuery(currentUserQuery);
  const users = useQuery(usersQuery);
  const loginAction = useMutation(() => ({
    mutationFn: (id: string) => login(id),
  }));
  const logoutAction = useMutation(() => ({ mutationFn: () => logout() }));

  return (
    <Show
      when={me.data}
      fallback={
        <form
          class="session-form"
          onSubmit={(event) => {
            event.preventDefault();
            const id = new FormData(event.currentTarget).get('id');
            loginAction.mutate(String(id));
          }}
        >
          <label for="user-id">Sign in as</label>
          <select id="user-id" name="id">
            <For each={users.data}>
              {(user) => <option value={user.id}>{user.name}</option>}
            </For>
          </select>
          <button type="submit" disabled={loginAction.isPending}>
            Sign in
          </button>
          {loginAction.error && <p role="alert">{loginAction.error.message}</p>}
        </form>
      }
    >
      {(user) => (
        <form
          class="session-form"
          onSubmit={(event) => {
            event.preventDefault();
            logoutAction.mutate();
          }}
        >
          <span>Signed in as {user().name}.</span>
          <button type="submit" disabled={logoutAction.isPending}>
            Sign out
          </button>
        </form>
      )}
    </Show>
  );
}

function UsersLayout() {
  return (
    <main class="page-inner">
      <h1>users</h1>
      <SessionForm />
      {/* Each data-dependent slot gets its own Loading boundary: under
          streaming SSR the shell flushes with the fallbacks, and each
          boundary's content flushes as its query settles — the nav after
          the (faster) users list, the outlet after the user detail. */}
      <Loading fallback={<p>Loading users…</p>}>
        <UsersNav />
      </Loading>
      <Loading fallback={<p>Loading user…</p>}>
        <Outlet />
      </Loading>
    </main>
  );
}

function UsersNav() {
  const users = useQuery(usersQuery);

  return (
    <nav class="users-nav" aria-label="Users">
      <For each={users.data}>
        {(user) => (
          <Link to="/users/$id" params={{ id: user.id }}>
            {user.name}
          </Link>
        )}
      </For>
    </nav>
  );
}
