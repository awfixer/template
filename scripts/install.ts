#!/usr/bin/env bun
// Interactive installer for the Solid 2 + TanStack fullstack template.
//
//   curl -fsSL https://template.acw.rest/install.ts | bun run -
//
// From a checkout of this template:
//   bun scripts/install.ts
//
// The script asks for a project name, copies the template (excluding local
// junk and this installer), renames the app/Worker metadata, writes `.env`
// with a generated SESSION_SECRET, then optionally runs `bun install` and
// creates the initial git commit.
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, openSync } from 'node:fs';
import {
  chmod,
  copyFile,
  mkdir,
  mkdtemp,
  readdir,
  rm,
  stat,
} from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { tmpdir } from 'node:os';
import {
  basename,
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from 'node:path';
import { createInterface, type Interface } from 'node:readline/promises';

const TEMPLATE_REPO = 'awfixer/template';
const TEMPLATE_BRANCHES = ['master', 'main'];
const TEMPLATE_PACKAGE_NAME = 'solid-fullstack-tanstack-template';
const DEFAULT_PROJECT_NAME = 'my-solid-app';

const EXCLUDED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  '.cloudflare',
  'audit-results',
  '.tanstack',
  '.direnv',
  '.playwright-mcp',
]);

const EXCLUDED_PATHS = new Set([
  'scripts/install.ts',
  'scripts/install.test.ts',
]);

export interface InstallOptions {
  name?: string;
  dir?: string;
  source?: string;
  yes: boolean;
  skipInstall: boolean;
  skipGit: boolean;
  help: boolean;
}

interface RunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

interface SourceRoot {
  root: string;
  cleanup?: () => Promise<void>;
}

// ---------------------------------------------------------------- prompts --

let prompts: Interface | undefined;
const queuedLines: string[] = [];

function promptInterface(): Interface {
  if (prompts) return prompts;
  let input: NodeJS.ReadableStream = process.stdin;
  if (!process.stdin.isTTY) {
    // When run as `curl ... | bun run -`, stdin is the script pipe, not the
    // keyboard. Read prompts from the controlling terminal instead so the
    // installer stays interactive.
    let fd: number | undefined;
    if (existsSync('/dev/tty')) {
      try {
        fd = openSync('/dev/tty', 'r');
      } catch {
        fd = undefined;
      }
    }
    if (fd === undefined) {
      throw new Error(
        'No interactive terminal is available. Pass --name <name> --yes (and --skip-install / --skip-git as needed).',
      );
    }
    closeSync(fd);
    input = createReadStream('/dev/tty');
  }
  prompts = createInterface({ input, output: process.stdout });
  // Lines that arrive while a command copies files or installs dependencies
  // are buffered so they are not lost before the next prompt.
  prompts.on('line', (line) => queuedLines.push(line));
  return prompts;
}

function closePrompts(): void {
  prompts?.close();
  prompts = undefined;
  queuedLines.length = 0;
}

async function ask(question: string, defaultValue = ''): Promise<string> {
  const suffix = defaultValue ? ` [${defaultValue}]` : '';
  const prompt = `${question}${suffix}: `;
  let answer: string;
  const queued = queuedLines.shift();
  if (queued !== undefined) {
    process.stdout.write(`${prompt}${queued}\n`);
    answer = queued;
  } else {
    answer = await promptInterface().question(prompt);
  }
  const trimmed = answer.trim();
  return trimmed || defaultValue;
}

async function askYesNo(
  question: string,
  defaultYes: boolean,
): Promise<boolean> {
  const hint = defaultYes ? 'Y/n' : 'y/N';
  const answer = (await ask(`${question} (${hint})`)).toLowerCase();
  if (!answer) return defaultYes;
  return answer === 'y' || answer === 'yes';
}

// ------------------------------------------------------------ arg parsing --

export function parseArgs(argv: string[]): InstallOptions {
  const options: InstallOptions = {
    yes: false,
    skipInstall: false,
    skipGit: false,
    help: false,
  };

  const takeValue = (index: number, flag: string): string => {
    const value = argv[index];
    if (!value) throw new Error(`${flag} requires a value`);
    return value;
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '-h' || arg === '--help') {
      options.help = true;
    } else if (arg === '-y' || arg === '--yes') {
      options.yes = true;
    } else if (arg === '--skip-install') {
      options.skipInstall = true;
    } else if (arg === '--skip-git') {
      options.skipGit = true;
    } else if (arg === '-n' || arg === '--name') {
      options.name = takeValue(++i, arg);
    } else if (arg.startsWith('--name=')) {
      options.name = arg.slice('--name='.length);
    } else if (arg === '--dir') {
      options.dir = takeValue(++i, arg);
    } else if (arg.startsWith('--dir=')) {
      options.dir = arg.slice('--dir='.length);
    } else if (arg === '--source') {
      options.source = takeValue(++i, arg);
    } else if (arg.startsWith('--source=')) {
      options.source = arg.slice('--source='.length);
    } else if (arg === '--') {
      continue;
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  return options;
}

function printHelp(): void {
  console.log(`Create a new Solid 2 + TanStack fullstack project from the template.

Usage:
  curl -fsSL https://template.acw.rest/install.ts | bun run -
  bun scripts/install.ts

Options:
  -n, --name <name>    Project/package/folder name (valid lowercase npm name)
      --dir <path>     Target directory (default: ./<name>)
      --source <dir>   Copy from a local template checkout instead of GitHub
  -y, --yes            Accept defaults for prompts (install deps + git commit)
      --skip-install   Do not run bun install
      --skip-git       Do not initialize git or create the initial commit
  -h, --help           Show this help

Prompts:
  Ask for the project name, then whether to install dependencies and create
  the initial git commit. A .env file with a generated SESSION_SECRET is
  written automatically.`);
}

// ------------------------------------------------------------- validation --

export function validateProjectName(name: string): string | null {
  if (!name) return 'Project name is required.';
  if (name.length > 214) return 'Project name must be at most 214 characters.';
  if (!/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
    return 'Use lowercase letters, numbers, dots, underscores, and hyphens; start with a letter or number.';
  }
  if (name === 'node_modules' || name === 'favicon.ico') {
    return 'That project name is reserved.';
  }
  return null;
}

export function slugifyProjectName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '')
    .replace(/-+/g, '-');
}

export function shouldCopyPath(relativePath: string): boolean {
  const normalized = relativePath.split('\\').join('/');
  const parts = normalized.split('/');
  if (
    parts.some((part) => EXCLUDED_DIRS.has(part) || part.startsWith('result-'))
  ) {
    return false;
  }
  if (
    normalized === '.env' ||
    (normalized.startsWith('.env.') && normalized !== '.env.example')
  ) {
    return false;
  }
  if (EXCLUDED_PATHS.has(normalized)) return false;
  return true;
}

export async function isTargetAvailable(target: string): Promise<boolean> {
  try {
    const info = await stat(target);
    if (!info.isDirectory()) return false;
    return (await readdir(target)).length === 0;
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'ENOENT'
    ) {
      return true;
    }
    throw error;
  }
}

// ---------------------------------------------------------------- copying --

async function copyDirectory(
  sourceRoot: string,
  targetRoot: string,
  relativePath: string,
  skipPrefix?: string,
): Promise<void> {
  const sourceDir = join(sourceRoot, relativePath);
  const entries = await readdir(sourceDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const childRelative = relativePath
      ? `${relativePath}/${entry.name}`
      : entry.name;
    if (!shouldCopyPath(childRelative)) continue;
    if (
      skipPrefix &&
      (childRelative === skipPrefix ||
        childRelative.startsWith(`${skipPrefix}/`))
    ) {
      continue;
    }

    const sourcePath = join(sourceRoot, childRelative);
    const targetPath = join(targetRoot, childRelative);

    if (entry.isDirectory()) {
      await mkdir(targetPath, { recursive: true });
      await copyDirectory(sourceRoot, targetRoot, childRelative, skipPrefix);
    } else if (entry.isFile()) {
      await mkdir(dirname(targetPath), { recursive: true });
      await copyFile(sourcePath, targetPath);
      const info = await stat(sourcePath);
      await chmod(targetPath, info.mode);
    } else if (entry.isSymbolicLink()) {
      await mkdir(dirname(targetPath), { recursive: true });
      await copyFile(sourcePath, targetPath);
    }
  }
}

async function rewriteTextFile(
  path: string,
  transform: (text: string) => string,
): Promise<void> {
  const file = Bun.file(path);
  if (!(await file.exists())) return;
  const before = await file.text();
  const after = transform(before);
  if (after !== before) await Bun.write(path, after);
}

export async function customizeProject(
  targetRoot: string,
  projectName: string,
): Promise<void> {
  const packagePath = join(targetRoot, 'package.json');
  const packageFile = Bun.file(packagePath);
  if (await packageFile.exists()) {
    const pkg = (await packageFile.json()) as {
      name?: string;
      description?: string;
    };
    pkg.name = projectName;
    pkg.description = 'Solid 2 + TanStack fullstack Bun app';
    await Bun.write(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);
  }

  for (const file of [
    'env.ts',
    '.env.example',
    'src/Document.tsx',
    'src/routes/__root.tsx',
    'src/routes/index.tsx',
    'src/routes/users.tsx',
    'src/routes/users.$id.tsx',
  ]) {
    await rewriteTextFile(join(targetRoot, file), (text) =>
      text.replaceAll('Solid App', projectName),
    );
  }

  await rewriteTextFile(join(targetRoot, 'README.md'), (text) => {
    let next = text.replace(/^# .+$/m, `# ${projectName}`);
    next = next.replace(/\n## Create a new project\n[\s\S]*?(?=\n## |$)/, '\n');
    next = next.replace(/\n## Template notes\n[\s\S]*?(?=\n## |$)/, '\n');
    return next;
  });

  await rewriteTextFile(join(targetRoot, 'cloudflare.ts'), (text) =>
    text
      .replace(
        /name: ['"]solid-fullstack-tanstack-template['"]/,
        `name: '${projectName}'`,
      )
      .replace(
        /domains: \[[^\]]*template\.acw\.rest[^\]]*\],?/,
        'domains: [], // add your Cloudflare Custom Domain(s) here',
      ),
  );

  await rewriteTextFile(join(targetRoot, 'flake.nix'), (text) =>
    text.replace(
      'description = "Solid 2 + TanStack fullstack Bun template dev shell";',
      `description = "${projectName} dev shell";`,
    ),
  );
}

export async function writeEnvFile(
  targetRoot: string,
  projectName: string,
): Promise<boolean> {
  const examplePath = join(targetRoot, '.env.example');
  if (!(await Bun.file(examplePath).exists())) return false;
  const secret = randomBytes(32).toString('base64');
  let env = await Bun.file(examplePath).text();
  env = env.replace(/^SESSION_SECRET=.*$/m, `SESSION_SECRET=${secret}`);
  if (/^# VITE_APP_NAME=.*$/m.test(env)) {
    env = env.replace(/^# VITE_APP_NAME=.*$/m, `VITE_APP_NAME=${projectName}`);
  } else if (!/^VITE_APP_NAME=/m.test(env)) {
    env += `${env.endsWith('\n') ? '' : '\n'}VITE_APP_NAME=${projectName}\n`;
  }
  await Bun.write(
    join(targetRoot, '.env'),
    env.endsWith('\n') ? env : `${env}\n`,
  );
  return true;
}

export async function copyTemplate(
  sourceRoot: string,
  targetRoot: string,
  projectName: string,
): Promise<void> {
  const sourceAbs = resolve(sourceRoot);
  const targetAbs = resolve(targetRoot);
  if (sourceAbs === targetAbs) {
    throw new Error(
      'Target directory must be different from the template source.',
    );
  }

  const relativeTarget = relative(sourceAbs, targetAbs).split(sep).join('/');
  const skipPrefix =
    relativeTarget &&
    !relativeTarget.startsWith('..') &&
    !isAbsolute(relativeTarget)
      ? relativeTarget
      : undefined;

  await mkdir(targetAbs, { recursive: true });
  await copyDirectory(sourceAbs, targetAbs, '', skipPrefix);
  await customizeProject(targetAbs, projectName);
}

// ----------------------------------------------------------------- remote --

async function fetchTemplateStaging(): Promise<SourceRoot> {
  let lastError: unknown;
  for (const branch of TEMPLATE_BRANCHES) {
    const url = `https://codeload.github.com/${TEMPLATE_REPO}/tar.gz/refs/heads/${branch}`;
    let response: Response;
    try {
      response = await fetch(url);
    } catch (error) {
      lastError = error;
      continue;
    }
    if (!response.ok) {
      lastError = new Error(`GET ${url} returned ${response.status}`);
      continue;
    }

    const stagingRoot = await mkdtemp(join(tmpdir(), 'solid-template-'));
    const archivePath = join(stagingRoot, 'template.tar.gz');
    const extractDir = join(stagingRoot, 'template');
    try {
      await Bun.write(
        archivePath,
        new Uint8Array(await response.arrayBuffer()),
      );
      await mkdir(extractDir, { recursive: true });
      const extracted = await runCommand([
        'tar',
        '-xzf',
        archivePath,
        '-C',
        extractDir,
        '--strip-components=1',
      ]);
      if (extracted.exitCode !== 0) {
        throw new Error(
          `tar failed: ${extracted.stderr.trim() || extracted.stdout.trim()}`,
        );
      }
      await rm(archivePath, { force: true });
      return {
        root: extractDir,
        cleanup: () => rm(stagingRoot, { recursive: true, force: true }),
      };
    } catch (error) {
      await rm(stagingRoot, { recursive: true, force: true });
      lastError = error;
    }
  }

  const detail =
    lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(
    `Could not download template from ${TEMPLATE_REPO}: ${detail}`,
  );
}

async function resolveSource(options: InstallOptions): Promise<SourceRoot> {
  if (options.source) {
    const root = resolve(options.source);
    if (!(await Bun.file(join(root, 'package.json')).exists())) {
      throw new Error(`--source ${root} does not contain package.json`);
    }
    return { root };
  }

  const isRealFile =
    !import.meta.path.endsWith('[stdin]') &&
    !import.meta.path.endsWith('[eval]');
  if (isRealFile) {
    const candidate = resolve(import.meta.dir, '..');
    const packageFile = Bun.file(join(candidate, 'package.json'));
    if (await packageFile.exists()) {
      const pkg = (await packageFile.json()) as { name?: string };
      if (pkg.name === TEMPLATE_PACKAGE_NAME) {
        return { root: candidate };
      }
    }
  }

  return fetchTemplateStaging();
}

// -------------------------------------------------------------- subprocess --

async function runCommand(
  args: string[],
  options: { cwd?: string; inherit?: boolean } = {},
): Promise<RunResult> {
  const inherit = options.inherit ?? false;
  const proc = Bun.spawn(args, {
    cwd: options.cwd,
    stdin: inherit ? 'inherit' : 'ignore',
    stdout: inherit ? 'inherit' : 'pipe',
    stderr: inherit ? 'inherit' : 'pipe',
    env: process.env,
  });
  const stdoutPromise =
    !inherit && proc.stdout
      ? new Response(proc.stdout as ReadableStream).text()
      : Promise.resolve('');
  const stderrPromise =
    !inherit && proc.stderr
      ? new Response(proc.stderr as ReadableStream).text()
      : Promise.resolve('');
  const [exitCode, stdout, stderr] = await Promise.all([
    proc.exited,
    stdoutPromise,
    stderrPromise,
  ]);
  return { exitCode, stdout, stderr };
}

async function initGitRepository(target: string): Promise<boolean> {
  const gitCheck = await runCommand(['git', '--version']);
  if (gitCheck.exitCode !== 0) {
    console.warn('git is not available; skipping git init.');
    return false;
  }

  const parentCheck = await runCommand([
    'git',
    '-C',
    target,
    'rev-parse',
    '--show-toplevel',
  ]);
  if (parentCheck.exitCode === 0) {
    const parentRoot = resolve(parentCheck.stdout.trim());
    if (parentRoot !== resolve(target)) {
      console.warn(
        `Target is inside the existing git repository ${parentRoot}; skipping git init.`,
      );
      return false;
    }
  }

  const init = await runCommand(['git', 'init'], { cwd: target });
  if (init.exitCode !== 0) {
    console.warn(`git init failed: ${init.stderr.trim()}`);
    return false;
  }
  const add = await runCommand(['git', 'add', '-A'], { cwd: target });
  if (add.exitCode !== 0) {
    console.warn(`git add failed: ${add.stderr.trim()}`);
    return false;
  }
  const commit = await runCommand(
    ['git', 'commit', '-m', 'chore: initial commit'],
    {
      cwd: target,
      inherit: true,
    },
  );
  if (commit.exitCode !== 0) {
    console.warn(
      'Initial commit failed. Configure git identity (git config --global user.name / user.email) and run `git commit -m "chore: initial commit"` in the project.',
    );
    return false;
  }
  return true;
}

// -------------------------------------------------------------------- main --

function printBanner(): void {
  console.log(`
  Solid 2 + TanStack fullstack template
  Bun-only · typed env · sessions · browser audits
`);
  console.log('Press Ctrl+C to cancel.\n');
}

async function promptProjectName(defaultName: string): Promise<string> {
  for (;;) {
    const raw = await ask('Project name', defaultName);
    const error = validateProjectName(raw);
    if (!error) return raw;
    const suggestion = slugifyProjectName(raw);
    if (
      suggestion &&
      suggestion !== raw &&
      validateProjectName(suggestion) === null
    ) {
      if (
        await askYesNo(
          `"${raw}" is not a valid package/folder name. Use "${suggestion}"?`,
          true,
        )
      ) {
        return suggestion;
      }
      continue;
    }
    console.error(error);
  }
}

async function main(): Promise<void> {
  const options = parseArgs(Bun.argv.slice(2));
  if (options.help) {
    printHelp();
    return;
  }

  printBanner();

  let projectName = options.name;
  if (projectName !== undefined) {
    const error = validateProjectName(projectName);
    if (error) {
      const suggestion = slugifyProjectName(projectName);
      const hint =
        suggestion && suggestion !== projectName ? ` Try "${suggestion}".` : '';
      throw new Error(`${error}${hint}`);
    }
  }

  let target: string;
  for (;;) {
    if (!projectName) {
      const defaultName =
        options.dir !== undefined
          ? slugifyProjectName(basename(resolve(process.cwd(), options.dir))) ||
            DEFAULT_PROJECT_NAME
          : DEFAULT_PROJECT_NAME;
      projectName = await promptProjectName(defaultName);
    }
    const candidate = options.dir
      ? resolve(process.cwd(), options.dir)
      : resolve(process.cwd(), projectName);

    if (await isTargetAvailable(candidate)) {
      target = candidate;
      break;
    }

    if (options.name !== undefined || options.dir !== undefined) {
      throw new Error(
        `Target directory ${candidate} already exists and is not empty. Choose another name or --dir.`,
      );
    }
    console.error(`\nDirectory ${candidate} already exists and is not empty.`);
    projectName = undefined;
  }

  console.log(`\nCreating "${projectName}" in ${target}...`);

  const source = await resolveSource(options);
  const targetExisted = existsSync(target);
  try {
    await copyTemplate(source.root, target, projectName);
    const envCreated = await writeEnvFile(target, projectName);
    console.log(
      `Copied template and customized package metadata${envCreated ? '; created .env with a generated SESSION_SECRET' : ''}.`,
    );
  } catch (error) {
    if (!targetExisted) {
      await rm(target, { recursive: true, force: true });
    }
    throw error;
  } finally {
    await source.cleanup?.();
  }

  let installed = false;
  if (options.skipInstall) {
    console.log('Skipped dependency install (--skip-install).');
  } else {
    const shouldInstall =
      options.yes ||
      (await askYesNo('Install dependencies now with bun install?', true));
    if (shouldInstall) {
      console.log('\nInstalling dependencies...\n');
      const install = await runCommand([process.execPath, 'install'], {
        cwd: target,
        inherit: true,
      });
      if (install.exitCode === 0) {
        installed = true;
      } else {
        console.error('bun install failed; run `bun install` in the project.');
        process.exitCode = 1;
      }
    }
  }

  let gitDone = false;
  if (options.skipGit) {
    console.log('Skipped git init (--skip-git).');
  } else {
    const shouldGit =
      options.yes ||
      (await askYesNo('Initialize git and create the initial commit?', true));
    if (shouldGit) {
      console.log('\nInitializing git repository...\n');
      gitDone = await initGitRepository(target);
    }
  }

  closePrompts();

  const displayTarget =
    target === resolve(process.cwd(), projectName)
      ? projectName
      : JSON.stringify(target);

  console.log(`\nDone. "${projectName}" is ready.\n`);
  console.log('Next steps:');
  if (!installed) {
    console.log(`  cd ${displayTarget}`);
    console.log('  bun install');
  } else {
    console.log(`  cd ${displayTarget}`);
  }
  if (!gitDone && !options.skipGit) {
    console.log(
      '  git init && git add -A && git commit -m "chore: initial commit"',
    );
  }
  console.log('  bun run dev');
  console.log('  bun run audit');
  console.log('\nDocs: README.md, AGENTS.md, docs/testing.md');
}

if (import.meta.main) {
  main()
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`\nError: ${message}`);
      process.exitCode = 1;
    })
    .finally(closePrompts);
}
