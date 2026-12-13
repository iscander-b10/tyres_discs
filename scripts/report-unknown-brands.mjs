/**
 * Отчёт брендов, которых нет в каноне. Сеть и Telegram не используются.
 *
 *   node scripts/report-unknown-brands.mjs brands.txt
 *   node scripts/report-unknown-brands.mjs brands.json
 *
 * txt — один raw-бренд на строку, пустые строки и строки с # пропускаются.
 * json — массив строк.
 * stdout — уникальные написания с known:false, после trim, по алфавиту.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = path.join(
  root,
  'src/services/suppliers/shared/brandCanonical.js'
);

function usage() {
  console.error(
    'Использование: node scripts/report-unknown-brands.mjs <brands.txt|brands.json>'
  );
}

function readBrands(filePath) {
  const text = fs.readFileSync(filePath, 'utf8');
  const trimmed = text.trim();
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed)) {
      throw new Error('JSON должен быть массивом строк');
    }
    return parsed;
  }

  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'));
}

const fileArg = process.argv[2];
if (!fileArg) {
  usage();
  process.exit(1);
}

const filePath = path.resolve(fileArg);
if (!fs.existsSync(filePath)) {
  console.error(`Файл не найден: ${filePath}`);
  usage();
  process.exit(1);
}

const source = fs.readFileSync(sourcePath, 'utf8');
const { collectUnknownBrands } = await import(
  `data:text/javascript,${encodeURIComponent(source)}`
);

let brands;
try {
  brands = readBrands(filePath);
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const unknown = collectUnknownBrands(brands);
if (unknown.length === 0) {
  console.error('неизвестных брендов нет');
} else {
  console.error(`неизвестных брендов: ${unknown.length}`);
  process.stdout.write(`${unknown.join('\n')}\n`);
}
