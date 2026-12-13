/**
 * List tyre rows that look like RunFlat in ShinaSu XLSX and Semisotnov XML.
 * Usage: node scripts/list-runflat-upstream.mjs
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchXmlJson, fetchExcelRows, envUrl } from '../yandex/catalog-sync/src/suppliers/fetch.js';
import {
  runflatFromSemisotnovTyreRow,
  runflatFromShinaSuTyreRow,
} from '../src/services/suppliers/shared/runflatFromSupplierText.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function parseEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  for (const line of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    let v = t.slice(eq + 1).trim();
    if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    map[t.slice(0, eq).trim()] = v;
  }
  return map;
}

const merged = {};
for (const f of ['.env', '.env.production', '.env.local']) {
  Object.assign(merged, parseEnvFile(path.join(root, f)));
}
for (const [k, v] of Object.entries(merged)) {
  if (!process.env[k] || /^https?:/i.test(v)) process.env[k] = v;
}

function isShinaSuRunFlat(row) {
  if (!runflatFromShinaSuTyreRow(row)) return null;
  const model = String(row['Модель'] ?? '');
  const nom = String(row['Номенклатура'] ?? '');
  const via = /run\s*flat|runflat/i.test(model) ? 'Модель' : 'Номенклатура';
  return { via };
}

function isSemisotnovRunFlat(row) {
  if (!runflatFromSemisotnovTyreRow(row)) return null;
  const model = String(row.Модель ?? '');
  const name = String(row.Наименование ?? '');
  if (/run\s*flat|runflat/i.test(model)) return { via: 'Модель', detail: model.trim() };
  if (/run\s*flat|runflat/i.test(name)) return { via: 'Наименование', detail: name.trim() };
  if (/(?:^|\s)RF(?:\s|$|[?.])/i.test(name)) {
    return { via: 'Наименование (RF)', detail: name.trim() };
  }
  return { via: 'Модель (RF)', detail: model.trim() };
}

function lineSemi(t, hit) {
  return [
    `Код: ${t.Код}`,
    `Бренд: ${t.Бренд}`,
    `Модель: ${String(t.Модель ?? '').trim()}`,
    `Наименование: ${String(t.Наименование ?? '').trim()}`,
    `Типоразмер: ${String(t.Типоразмер ?? '').trim()}`,
    `Сработало: ${hit.via}`,
  ].join('\n');
}

function lineShina(row, hit) {
  return [
    `Код: ${row['Код']}`,
    `Бренд: ${row['Бренд']}`,
    `Модель: ${String(row['Модель'] ?? '').trim()}`,
    `Номенклатура: ${String(row['Номенклатура'] ?? '').trim()}`,
    `Размер: ${row['Ширина']}/${row['Высота']}R${row['Диаметр']}`,
    `Сработало: ${hit.via}`,
  ].join('\n');
}

console.log('Загрузка ШинаСу...');
const xls = await fetchExcelRows(envUrl('SHINASU_URL', 'REACT_APP_SHINASU_URL'));
const shinaTyres = xls.filter(
  (r) => String(r['Номенклатурная группа'] || '').trim() === 'Легковые шины'
);

const shinaHits = [];
for (const row of shinaTyres) {
  const hit = isShinaSuRunFlat(row);
  if (hit) shinaHits.push({ row, hit });
}

console.log('Загрузка Семисотнов...');
const semi = await fetchXmlJson(
  envUrl('SEMISOTNOV_TYRES_URL', 'REACT_APP_SEMISOTNOV_TYRES_URL')
);
let slist = semi?.Выгрузка_Шины?.Шина;
if (slist && !Array.isArray(slist)) slist = [slist];

const semiHits = [];
for (const t of slist || []) {
  const hit = isSemisotnovRunFlat(t);
  if (hit) semiHits.push({ t, hit });
}

// FR-only in Описание (not RunFlat) — for user reassurance
const frOnlyDesc = shinaTyres.filter((r) => {
  const model = String(r['Модель'] ?? '');
  const nom = String(r['Номенклатура'] ?? '');
  const desc = String(r['Описание'] ?? '');
  if (isShinaSuRunFlat(r)) return false;
  return /\bFR\b/i.test(desc) || /\bFR\b/i.test(model) || /\bFR\b/i.test(nom);
});

const outPath = path.join(root, 'scripts', 'runflat-upstream-report.txt');
const chunks = [];

chunks.push('='.repeat(72));
chunks.push(`ОТЧЁТ RunFlat в сырых прайсах — ${new Date().toISOString()}`);
chunks.push('Критерий RunFlat: Run Flat / RunFlat / RUNFLAT в Модель или Номенклатура (ШинаСу)');
chunks.push('Семисотнов: то же + отдельный токен RF в Наименование/Модель');
chunks.push('FR (фрикционная) в Описание НЕ считается RunFlat');
chunks.push('='.repeat(72));

chunks.push('');
chunks.push(`### ШИНАСУ — позиции RunFlat: ${shinaHits.length} из ${shinaTyres.length} легковых шин`);
chunks.push('');
shinaHits.forEach(({ row, hit }, i) => {
  chunks.push(`--- ${i + 1} ---`);
  chunks.push(lineShina(row, hit));
  chunks.push('');
});

chunks.push('='.repeat(72));
chunks.push(`### СЕМИСОТНОВ — позиции RunFlat / RF: ${semiHits.length} из ${slist?.length ?? 0} шин`);
chunks.push('');
semiHits.forEach(({ t, hit }, i) => {
  chunks.push(`--- ${i + 1} ---`);
  chunks.push(lineSemi(t, hit));
  chunks.push('');
});

chunks.push('='.repeat(72));
chunks.push(
  `### ШИНАСУ — примеры FR без RunFlat (только в описании/названии, НЕ в списке выше): ${frOnlyDesc.length}`
);
chunks.push('(первые 15 для проверки, что FR ≠ RunFlat)');
chunks.push('');
frOnlyDesc.slice(0, 15).forEach((r, i) => {
  chunks.push(
    `--- FR sample ${i + 1} ---\nКод: ${r['Код']}\nМодель: ${String(r['Модель']).trim()}\nНоменклатура: ${String(r['Номенклатура']).slice(0, 100)}`
  );
  const desc = String(r['Описание'] ?? '');
  if (desc) chunks.push(`Описание (фрагмент): ${desc.slice(0, 120)}...`);
  chunks.push('');
});

fs.writeFileSync(outPath, chunks.join('\n'), 'utf8');

console.log('');
console.log(`ШинаСу RunFlat: ${shinaHits.length}`);
console.log(`Семисотнов RunFlat/RF: ${semiHits.length}`);
console.log(`ШинаСу FR-only (не RunFlat): ${frOnlyDesc.length}`);
console.log(`Полный отчёт: ${outPath}`);
console.log('');

for (const { row, hit } of shinaHits) {
  console.log(`[ШинаСу] ${row['Код']} | ${hit.via} | ${String(row['Модель']).trim()}`);
}
for (const { t, hit } of semiHits) {
  console.log(`[Семисотнов] ${t.Код} | ${hit.via} | ${String(t.Модель).trim().slice(0, 60)}`);
}