#!/usr/bin/env bun
// Client asset budgets + secret leak scan. Runs after `bun run build:node` (or
// `bun run build`): reads dist/client and fails if the shipped client bytes
// exceed the template's ceilings or if a server secret appears in the bundle.
//
//   bun run budget
//
// Budgets are deliberately small and static (no browser needed). Raise one
// only with measured evidence in the change summary.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { extname, relative, resolve } from 'node:path';

const ROOT = resolve(import.meta.dir, '..');
const CLIENT = resolve(ROOT, 'dist/client');
const REPORT = resolve(ROOT, 'audit-results/budget.json');

const LIMITS = {
  // Raw bytes of every client .js file (excluding precompressed copies).
  totalJs: Number(process.env.BUDGET_JS_TOTAL || 450 * 1024),
  // Largest single client .js file.
  maxJsFile: Number(process.env.BUDGET_JS_FILE || 200 * 1024),
  // Raw bytes of every client .css file (styles are inlined in SSR HTML;
  // this catches stylesheets added later).
  totalCss: Number(process.env.BUDGET_CSS_TOTAL || 40 * 1024),
  // Everything else under dist/client (images, fonts, html, favicon...).
  totalOther: Number(process.env.BUDGET_OTHER_TOTAL || 500 * 1024),
};

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = resolve(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walk(full));
    else out.push({ full, size: stat.size });
  }
  return out;
}

function findSecretValues() {
  const values = [];
  const raw = process.env.SESSION_SECRET ?? '';
  for (const part of raw.split(',')) {
    const secret = part.trim();
    // Only scan secrets long enough to be meaningful; short test values would
    // produce false positives on ordinary bundle text.
    if (secret.length >= 16) values.push(secret);
  }
  return values;
}

function scanForSecretLeaks(files, secrets) {
  const leaks = [];
  const textFiles = files.filter((file) =>
    /\.(js|mjs|css|html|json|txt|svg|webmanifest)$/.test(file.full),
  );
  for (const file of textFiles) {
    if (file.size > 2 * 1024 * 1024) continue;
    const text = readFileSync(file.full, 'utf8');
    for (const secret of secrets) {
      if (text.includes(secret)) {
        leaks.push(
          `${relative(CLIENT, file.full)} contains the SESSION_SECRET value`,
        );
      }
    }
    // Server env modules must never reach the client graph.
    if (text.includes('virtual:solid-env/server')) {
      leaks.push(
        `${relative(CLIENT, file.full)} references virtual:solid-env/server`,
      );
    }
  }
  return leaks;
}

if (!existsSync(CLIENT)) {
  console.error(
    'No dist/client build found. Run `bun run build` (or `build:node`) first.',
  );
  process.exit(2);
}

const files = walk(CLIENT);
const shipped = files.filter((file) => !/\.(gz|br)$/.test(file.full));
const jsFiles = shipped.filter((file) => extname(file.full) === '.js');
const cssFiles = shipped.filter((file) => extname(file.full) === '.css');
const otherFiles = shipped.filter(
  (file) => !['.js', '.css'].includes(extname(file.full)),
);

const sum = (list) => list.reduce((total, file) => total + file.size, 0);
const totals = {
  totalJs: sum(jsFiles),
  totalCss: sum(cssFiles),
  totalOther: sum(otherFiles),
};
const largestJs = jsFiles
  .map((file) => ({ file: relative(CLIENT, file.full), bytes: file.size }))
  .sort((a, b) => b.bytes - a.bytes)[0] ?? { file: null, bytes: 0 };

const failures = [];
for (const [key, limit] of Object.entries({
  totalJs: LIMITS.totalJs,
  maxJsFile: LIMITS.maxJsFile,
  totalCss: LIMITS.totalCss,
  totalOther: LIMITS.totalOther,
})) {
  const actual = key === 'maxJsFile' ? largestJs.bytes : totals[key];
  if (actual > limit) {
    failures.push(`${key} ${actual} bytes > ${limit} bytes`);
  }
}

const secrets = findSecretValues();
const leaks = scanForSecretLeaks(files, secrets);
for (const leak of leaks) failures.push(`secret leak: ${leak}`);

const report = {
  generatedAt: new Date().toISOString(),
  limits: LIMITS,
  totals,
  largestJs,
  files: shipped
    .map((file) => ({ file: relative(CLIENT, file.full), bytes: file.size }))
    .sort((a, b) => b.bytes - a.bytes),
  secretScan: { scannedSecrets: secrets.length, leaks },
  passed: failures.length === 0,
  failures,
};
mkdirSync(resolve(ROOT, 'audit-results'), { recursive: true });
writeFileSync(REPORT, JSON.stringify(report, null, 2));

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
console.log(
  `Budget: JS ${kb(totals.totalJs)} / ${kb(LIMITS.totalJs)}, largest JS ${kb(largestJs.bytes)} (${largestJs.file ?? 'none'}) / ${kb(LIMITS.maxJsFile)}, CSS ${kb(totals.totalCss)} / ${kb(LIMITS.totalCss)}, other ${kb(totals.totalOther)} / ${kb(LIMITS.totalOther)}`,
);
if (failures.length > 0) {
  console.error('Budget failed:');
  for (const failure of failures) console.error(`  ${failure}`);
  process.exit(1);
}
console.log('Budget passed.');
