import { afterEach, describe, expect, test } from 'bun:test';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import {
  copyTemplate,
  isTargetAvailable,
  parseArgs,
  shouldCopyPath,
  slugifyProjectName,
  validateProjectName,
  writeEnvFile,
} from './install';

let tempRoot: string | undefined;

afterEach(async () => {
  if (tempRoot) {
    await rm(tempRoot, { recursive: true, force: true });
    tempRoot = undefined;
  }
});

async function put(root: string, path: string, content: string): Promise<void> {
  const file = join(root, path);
  await mkdir(dirname(file), { recursive: true });
  await Bun.write(file, content);
}

async function makeFixture(): Promise<{ source: string; target: string }> {
  tempRoot = await mkdtemp(join(tmpdir(), 'solid-install-test-'));
  const source = join(tempRoot, 'source');
  const target = join(tempRoot, 'acme-app');
  await put(
    source,
    'package.json',
    JSON.stringify({
      name: 'solid-fullstack-tanstack-template',
      description: 'old',
    }),
  );
  await put(
    source,
    'README.md',
    `# Solid 2 fullstack + TanStack template

Intro copy.

## Create a new project

Old install command.

## Template notes

Old template notes.

## Links

- link
`,
  );
  await put(source, 'env.ts', `export default 'Solid App';\n`);
  await put(
    source,
    '.env.example',
    `SESSION_SECRET=\n\n# VITE_APP_NAME=Solid App\n`,
  );
  await put(source, '.env', 'SESSION_SECRET=local-secret\n');
  await put(source, '.env.local', 'VITE_APP_NAME=local\n');
  await put(source, 'src/Document.tsx', '<title>Solid App</title>\n');
  await put(
    source,
    'flake.nix',
    'description = "Solid 2 + TanStack fullstack Bun template dev shell";\n',
  );
  await put(
    source,
    'cloudflare.ts',
    `export const cloudflareWorker = {
  name: 'solid-fullstack-tanstack-template',
  domains: ['template.acw.rest'],
};
`,
  );
  await put(source, '.cloudflare/output/v1/config.json', '{}\n');
  await put(source, 'scripts/install.ts', 'installer\n');
  await put(source, 'scripts/install.test.ts', 'test\n');
  await put(source, 'scripts/keep.txt', 'keep\n');
  await put(source, 'node_modules/pkg/index.js', 'dep\n');
  await put(source, '.git/config', '[core]\n');
  await put(source, 'audit-results/a11y.json', '{}\n');
  return { source, target };
}

describe('installer', () => {
  test('validates and suggests project names', () => {
    expect(validateProjectName('acme-app')).toBeNull();
    expect(validateProjectName('My App')).toContain('lowercase');
    expect(validateProjectName('-bad')).toContain('lowercase');
    expect(validateProjectName('node_modules')).toContain('reserved');
    expect(slugifyProjectName('My Cool App!')).toBe('my-cool-app');
  });

  test('parses CLI options', () => {
    expect(
      parseArgs([
        '--name',
        'acme',
        '--dir=out',
        '--yes',
        '--skip-install',
        '--skip-git',
      ]),
    ).toEqual({
      name: 'acme',
      dir: 'out',
      yes: true,
      skipInstall: true,
      skipGit: true,
      help: false,
    });
    expect(() => parseArgs(['--bogus'])).toThrow('Unknown argument');
  });

  test('filters local junk, env files, and the installer itself', () => {
    expect(shouldCopyPath('src/App.tsx')).toBe(true);
    expect(shouldCopyPath('.env.example')).toBe(true);
    expect(shouldCopyPath('.env')).toBe(false);
    expect(shouldCopyPath('.env.local')).toBe(false);
    expect(shouldCopyPath('node_modules/pkg/index.js')).toBe(false);
    expect(shouldCopyPath('.git/config')).toBe(false);
    expect(shouldCopyPath('audit-results/a11y.json')).toBe(false);
    expect(shouldCopyPath('.cloudflare/output/v1/config.json')).toBe(false);
    expect(shouldCopyPath('scripts/install.ts')).toBe(false);
    expect(shouldCopyPath('scripts/install.test.ts')).toBe(false);
  });

  test('copies the template and customizes app metadata', async () => {
    const { source, target } = await makeFixture();
    await copyTemplate(source, target, 'acme-app');

    const pkg = (await Bun.file(join(target, 'package.json')).json()) as {
      name: string;
      description: string;
    };
    expect(pkg.name).toBe('acme-app');
    expect(pkg.description).toBe('Solid 2 + TanStack fullstack Bun app');

    const readme = await Bun.file(join(target, 'README.md')).text();
    expect(readme).toStartWith('# acme-app\n');
    expect(readme).not.toContain('## Template notes');
    expect(readme).not.toContain('## Create a new project');
    expect(readme).toContain('## Links');

    expect(await Bun.file(join(target, 'env.ts')).text()).toContain(
      "'acme-app'",
    );
    expect(await Bun.file(join(target, 'src/Document.tsx')).text()).toContain(
      '<title>acme-app</title>',
    );
    expect(await Bun.file(join(target, 'flake.nix')).text()).toContain(
      'description = "acme-app dev shell";',
    );
    const workerConfig = await Bun.file(join(target, 'cloudflare.ts')).text();
    expect(workerConfig).toContain("name: 'acme-app'");
    expect(workerConfig).toContain('domains: [], // add your Cloudflare');
    expect(workerConfig).not.toContain('here,');
    expect(workerConfig).not.toContain('template.acw.rest');

    expect(await Bun.file(join(target, 'scripts/keep.txt')).exists()).toBe(
      true,
    );
    for (const excluded of [
      '.env',
      '.env.local',
      'scripts/install.ts',
      'scripts/install.test.ts',
      'node_modules/pkg/index.js',
      '.git/config',
      'audit-results/a11y.json',
      '.cloudflare/output/v1/config.json',
    ]) {
      expect(await Bun.file(join(target, excluded)).exists()).toBe(false);
    }
  });

  test('writes .env with a generated secret and app name', async () => {
    const { source, target } = await makeFixture();
    await copyTemplate(source, target, 'acme-app');
    expect(await writeEnvFile(target, 'acme-app')).toBe(true);

    const env = await Bun.file(join(target, '.env')).text();
    const match = env.match(/^SESSION_SECRET=(.+)$/m);
    expect(match).not.toBeNull();
    expect(match?.[1]!.length).toBe(44);
    expect(env).toContain('VITE_APP_NAME=acme-app');
    expect(env).not.toContain('# VITE_APP_NAME=');
  });

  test('detects whether a target directory is available', async () => {
    tempRoot = await mkdtemp(join(tmpdir(), 'solid-install-test-'));
    const absent = join(tempRoot, 'absent');
    const empty = join(tempRoot, 'empty');
    const full = join(tempRoot, 'full');
    await mkdir(empty);
    await put(full, 'file.txt', 'x');
    await put(tempRoot, 'file.txt', 'x');

    expect(await isTargetAvailable(absent)).toBe(true);
    expect(await isTargetAvailable(empty)).toBe(true);
    expect(await isTargetAvailable(full)).toBe(false);
    expect(await isTargetAvailable(join(tempRoot, 'file.txt'))).toBe(false);
  });
});
