// Bun test preload: compiles Solid JSX with the native compiler and points
// the framework at the right build (browser dev build in jsdom files, server
// dev build everywhere else) with the same virtual env contract as the Vite
// plugin. Everything here is Bun's own plugin API — no Vitest.
import { plugin } from 'bun';
import { transform } from '@solidjs/compiler';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = import.meta.dir;
const webDist = join(root, 'node_modules/@solidjs/web/dist');
const solidDist = join(root, 'node_modules/solid-js/dist');
const signalsDist = join(root, 'node_modules/@solidjs/signals/dist');

plugin({
  name: 'solid test preload',
  setup(build) {
    const browser = () => typeof document !== 'undefined';

    build.onResolve({ filter: /^@solidjs\/web$/ }, () => ({
      path: join(webDist, browser() ? 'web.dev.js' : 'server.dev.js'),
    }));
    build.onResolve({ filter: /^solid-js$/ }, () => ({
      path: join(solidDist, browser() ? 'solid.dev.js' : 'server.dev.js'),
    }));
    build.onResolve({ filter: /^@solidjs\/signals$/ }, () => ({
      path: join(signalsDist, 'dev.js'),
    }));
    build.onResolve({ filter: /^@solidjs\/signals\/attribution$/ }, () => ({
      path: join(signalsDist, 'dev.attribution.js'),
    }));
    build.onResolve({ filter: /^virtual:solid-env\/server$/ }, () => ({
      path: join(root, 'test-env-server-stub.ts'),
    }));
    // `server-only` is resolved by the Solid Vite plugin in app builds; in
    // Bun tests it is a no-op marker (tests run server-side).
    build.onResolve({ filter: /^server-only$/ }, () => ({
      path: join(root, 'test-server-only-stub.ts'),
    }));

    build.onLoad({ filter: /\/src\/.*\.tsx$/ }, ({ path }) => {
      const source = readFileSync(path, 'utf8');
      const result = transform(source, {
        filename: path,
        generate: browser() ? 'dom' : 'ssr',
        dev: true,
      });
      // The Solid compiler transforms JSX but leaves TypeScript syntax in
      // place; the ts loader lets Bun strip the remaining types.
      return { contents: result.code, loader: 'ts' };
    });
  },
});
