import { createFileRoute } from '@tanstack/solid-router';

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'Home - Solid App' },
      {
        name: 'description',
        content:
          'A heavily opinionated website template built to allow design innovation in an environment made for AI model usage and optimized for NixOS.',
      },
    ],
  }),
  component: Home,
});

function Home() {
  return (
    <main class="page home">
      <div class="home-dial" aria-hidden="true" />
      <h1>template</h1>
      <p class="home-caption">
        A heavily opinionated website template built to allow design innovation
        in an environment made for AI model usage and optimized for NixOS.
      </p>
      <p class="home-links caps">
        <a href="/install.ts">install.ts</a>
        <span class="home-links-sep" aria-hidden="true">
          /
        </span>
        <span>cloudflare workers</span>
      </p>
    </main>
  );
}
