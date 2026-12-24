import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const entry = path.join(__dirname, 'pirelli-winter-alias-sku-verify-entry.js');
const outfile = path.join(__dirname, 'pirelli-winter-alias-sku-verify.bundle.cjs');

function parseEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    map[trimmed.slice(0, eq).trim()] = value;
  }
  return map;
}

const merged = {};
for (const f of [
  path.join(root, '.env'),
  path.join(root, '.env.local'),
  path.join(root, '.env.development'),
  path.join(root, '.env.development.local'),
  path.join(root, '.env.production'),
  path.join(root, '.env.production.local'),
]) {
  Object.assign(merged, parseEnvFile(f));
}
for (const [key, value] of Object.entries(merged)) {
  if (process.env[key] == null || process.env[key] === '') process.env[key] = value;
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

const result = spawnSync(process.execPath, [outfile], {
  cwd: root,
  env: process.env,
  encoding: 'utf8',
  maxBuffer: 80 * 1024 * 1024,
});

const outJson = path.join(root, 'scripts', 'output', 'pirelli-winter-alias-sku-verify.json');
fs.mkdirSync(path.dirname(outJson), { recursive: true });
fs.writeFileSync(outJson, result.stdout || '');
if (result.stderr) process.stderr.write(result.stderr);
process.exit(result.status ?? 1);