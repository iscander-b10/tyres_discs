/**
 * Список уникальных model по бренду и сезону.
 *
 *   node scripts/list-brand-tyre-models.mjs Ikon s
 *   node scripts/list-brand-tyre-models.mjs "Nokian Tyres" w false
 *   node scripts/list-brand-tyre-models.mjs --raw Yokohama s
 */

import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const mode = argv[0] === '--raw'
  ? 'raw'
  : argv[0] === '--shinasu-safe'
    ? 'shinasu-safe'
    : 'sync';
const bundleArgs = mode === 'sync' ? argv : argv.slice(1);
const entryName =
  mode === 'raw'
    ? 'raw-entry.js'
    : mode === 'shinasu-safe'
      ? 'shinasu-safe-entry.js'
      : 'entry.js';
const bundleName =
  mode === 'raw'
    ? '.raw-bundle.cjs'
    : mode === 'shinasu-safe'
      ? '.shinasu-safe-bundle.cjs'
      : '.bundle.cjs';
const entry = path.join(__dirname, 'list-brand-tyre-models', entryName);
const outfile = path.join(__dirname, 'list-brand-tyre-models', bundleName);

function parseEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  const text = fs.readFileSync(filePath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    map[key] = value;
  }
  return map;
}

const envFiles = [
  path.join(root, '.env'),
  path.join(root, '.env.local'),
  path.join(root, '.env.development'),
  path.join(root, '.env.development.local'),
  path.join(root, '.env.production'),
  path.join(root, '.env.production.local'),
  path.join(root, 'yandex', 'catalog-sync', '.env'),
];

const merged = {};
for (const f of envFiles) {
  Object.assign(merged, parseEnvFile(f));
}
for (const [key, value] of Object.entries(merged)) {
  if (process.env[key] == null || process.env[key] === '') {
    process.env[key] = value;
  }
}

const require = createRequire(path.join(root, 'package.json'));
let esbuild;
try {
  esbuild = require('esbuild');
} catch {
  esbuild = createRequire(path.join(root, 'yandex', 'catalog-sync', 'package.json'))(
    'esbuild'
  );
}

await esbuild.build({
  entryPoints: [entry],
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  outfile,
  logLevel: 'error',
});

const result = spawnSync(process.execPath, [outfile, ...bundleArgs], {
  cwd: root,
  env: process.env,
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
});

if (result.stderr) process.stderr.write(result.stderr);
process.stdout.write(result.stdout || '');
process.exit(result.status ?? 1);