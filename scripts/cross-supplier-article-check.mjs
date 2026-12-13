/**
 * Cross-supplier raw article check: same tyre SKU across 5 upstream feeds.
 * Usage: node scripts/cross-supplier-article-check.mjs
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchJson, fetchXmlJson, fetchExcelRows, envUrl } from '../yandex/catalog-sync/src/suppliers/fetch.js';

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
for (const [k, v] of Object.entries(parseEnvFile(path.join(root, '.env.production')))) {
  if (/^https?:/i.test(v)) merged[k] = v;
}
for (const [k, v] of Object.entries(merged)) {
  if (!process.env[k] || /^https?:/i.test(v)) process.env[k] = v;
}

const CASES = [
  {
    label: '205/55R16 Ikon Character 8 studded',
    w: 205,
    p: 55,
    d: 16,
    modelRe: /character\s*(ice\s*)?8|характер\s*8/i,
    brandRe: /ikon|икон/i,
    studded: true,
  },
  {
    label: '185/65R15 Ikon Character 7 studded',
    w: 185,
    p: 65,
    d: 15,
    modelRe: /character\s*(ice\s*)?7|характер\s*7/i,
    brandRe: /ikon|икон/i,
    studded: true,
  },
];

const norm = (s) => String(s ?? '').toLowerCase();
const hasStud = (v) =>
  v === true ||
  /^(да|yes|1|true)$/i.test(String(v).trim()) ||
  /шип/i.test(String(v));

function pickArticle(supplier, row) {
  if (supplier === 'shinservice') return row.sku;
  if (supplier === 'fourtochki' || supplier === 'vershina') return row.cae;
  if (supplier === 'semisotnov') return row.Код ?? row['Код'];
  if (supplier === 'shinasu') return row['Код'];
  return null;
}

function interestingFields(row) {
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    const lk = String(k).toLowerCase();
    if (/cae|sku|код|ean|gtin|barcode|artic|арт|ipc|vendor|nomencl/i.test(lk)) {
      out[k] = v;
    }
  }
  return out;
}

function matchShinservice(tyre, c) {
  const dNum = parseInt(String(tyre.diameter).replace(/[^0-9]/g, ''), 10);
  if (Number(tyre.width) !== c.w || Number(tyre.profile) !== c.p || dNum !== c.d) {
    return false;
  }
  if (!c.brandRe.test(norm(tyre.brand)) || !c.modelRe.test(norm(tyre.model))) {
    return false;
  }
  if (c.studded && !hasStud(tyre.pins)) return false;
  return true;
}

function matchFourVersh(tyre, c) {
  const dNum = parseInt(String(tyre.diameter).replace(/[^0-9]/g, ''), 10);
  if (Number(tyre.width) !== c.w || Number(tyre.height) !== c.p || dNum !== c.d) {
    return false;
  }
  if (!c.brandRe.test(norm(tyre.brand)) || !c.modelRe.test(norm(tyre.model))) {
    return false;
  }
  if (c.studded && !hasStud(tyre.thorn)) return false;
  return true;
}

function matchSemisotnov(tyre, c) {
  const sz = String(tyre.Типоразмер || '');
  if (
    !sz.includes(String(c.w)) ||
    !sz.includes(String(c.p)) ||
    !new RegExp(`r\\s*${c.d}`, 'i').test(sz)
  ) {
    return false;
  }
  const blob = norm([tyre.Бренд, tyre.Модель, tyre.Наименование].join(' '));
  if (!c.brandRe.test(blob) || !c.modelRe.test(blob)) return false;
  if (c.studded && !/шип/i.test(String(tyre.Шипы || ''))) return false;
  return true;
}

function matchShinasu(row, c) {
  if (String(row['Номенклатурная группа'] || '').trim() !== 'Легковые шины') {
    return false;
  }
  if (Number(row['Ширина']) !== c.w || Number(row['Высота']) !== c.p) return false;
  if (parseInt(String(row['Диаметр']).replace(',', '.'), 10) !== c.d) return false;
  const blob = norm([row['Бренд'], row['Модель'], row['Номенклатура']].join(' '));
  if (!c.brandRe.test(blob) || !c.modelRe.test(blob)) return false;
  if (c.studded && !hasStud(row['Наличие шипов'])) return false;
  return true;
}

function summarize(supplier, row, extra = {}) {
  return {
    supplier,
    article: String(pickArticle(supplier, row) ?? ''),
    interesting: interestingFields(row),
    rawKeys: Object.keys(row).sort(),
    ...extra,
  };
}

const suppliers = {};

console.log('Fetching shinservice...');
const ss = await fetchJson(
  envUrl('SHINSERVICE_TYRES_URL', 'REACT_APP_SHINSERVICE_TYRES_URL')
);
suppliers.shinservice = (ss.tyre || [])
  .filter((t) => CASES.some((c) => matchShinservice(t, c)))
  .map((t) => {
    const cases = CASES.filter((c) => matchShinservice(t, c)).map((x) => x.label);
    return summarize('shinservice', t, {
      cases,
      brand: t.brand,
      model: t.model,
      load: `${t.loadIndex}${t.speedIndex}`,
      pins: t.pins,
    });
  });

console.log('Fetching fourtochki...');
const four = await fetchJson(envUrl('FOURTOCHKI_TYRES_URL', 'REACT_APP_4TOCHKI_TYRES_URL'));
suppliers.fourtochki = (four.tires || [])
  .filter((t) => CASES.some((c) => matchFourVersh(t, c)))
  .map((t) => {
    const cases = CASES.filter((c) => matchFourVersh(t, c)).map((x) => x.label);
    return summarize('fourtochki', t, {
      cases,
      brand: t.brand,
      model: t.model,
      load: `${t.load_index}${t.speed_index}`,
      thorn: t.thorn,
    });
  });

console.log('Fetching vershina...');
const ver = await fetchXmlJson(
  envUrl('VERSHINA_TYRES_URL', 'REACT_APP_VERSHINA_TYRES_URL')
);
let vlist = ver.data?.tyres || [];
if (!Array.isArray(vlist)) vlist = vlist ? [vlist] : [];
suppliers.vershina = vlist
  .filter((t) => CASES.some((c) => matchFourVersh(t, c)))
  .map((t) => {
    const cases = CASES.filter((c) => matchFourVersh(t, c)).map((x) => x.label);
    return summarize('vershina', t, {
      cases,
      brand: t.brand,
      model: t.model,
      load: t.load_speed_index,
      thorn: t.thorn,
    });
  });

console.log('Fetching semisotnov...');
const semi = await fetchXmlJson(
  envUrl('SEMISOTNOV_TYRES_URL', 'REACT_APP_SEMISOTNOV_TYRES_URL')
);
let slist = semi?.Выгрузка_Шины?.Шина;
if (slist && !Array.isArray(slist)) slist = [slist];
suppliers.semisotnov = (slist || [])
  .filter((t) => CASES.some((c) => matchSemisotnov(t, c)))
  .map((t) => {
    const cases = CASES.filter((c) => matchSemisotnov(t, c)).map((x) => x.label);
    return summarize('semisotnov', t, {
      cases,
      brand: t.Бренд,
      model: t.Модель,
      name: t.Наименование,
      size: t.Типоразмер,
    });
  });

console.log('Fetching shinasu...');
const xls = await fetchExcelRows(envUrl('SHINASU_URL', 'REACT_APP_SHINASU_URL'));
suppliers.shinasu = xls
  .filter((r) => CASES.some((c) => matchShinasu(r, c)))
  .map((r) => {
    const cases = CASES.filter((c) => matchShinasu(r, c)).map((x) => x.label);
    return summarize('shinasu', r, {
      cases,
      brand: r['Бренд'],
      model: r['Модель'],
      name: r['Номенклатура'],
      load: `${r['Индекс нагрузки']}/${r['Индекс скорости']}`,
    });
  });

for (const c of CASES) {
  console.log(`\n========== ${c.label} ==========`);
  const hits = [];
  for (const [sup, rows] of Object.entries(suppliers)) {
    const matched = rows.filter((r) => r.cases.includes(c.label));
    console.log(`\n[${sup}] rows: ${matched.length}`);
    for (const r of matched) {
      console.log(JSON.stringify(r, null, 2));
      hits.push({ sup, article: r.article, interesting: r.interesting });
    }
  }

  const byArticle = new Map();
  for (const h of hits) {
    if (!h.article) continue;
    if (!byArticle.has(h.article)) byArticle.set(h.article, []);
    byArticle.get(h.article).push(h.sup);
  }
  const sharedArticle = [...byArticle.entries()].filter(
    ([, s]) => new Set(s).size > 1
  );
  console.log('\n--- Cross-supplier SAME article string ---');
  console.log(sharedArticle.length ? JSON.stringify(sharedArticle, null, 2) : 'NONE');

  const articles = hits.map((h) => h.article).filter(Boolean);
  const uniq = [...new Set(articles)];
  console.log(`Distinct articles (${uniq.length}): ${uniq.join(' | ')}`);

  if (hits.length >= 2) {
    const valueSets = hits.map(
      (h) =>
        new Set([
          h.article,
          ...Object.values(h.interesting)
            .map((v) => String(v).trim())
            .filter(Boolean),
        ])
    );
    let common = [...valueSets[0]];
    for (let i = 1; i < valueSets.length; i++) {
      common = common.filter((v) => valueSets[i].has(v));
    }
    console.log(
      'Common values in article/code-like fields across ALL matched rows:',
      common.length ? common : 'NONE'
    );
  }

  const fourArt = hits.find((h) => h.sup === 'fourtochki')?.article;
  const verArt = hits.find((h) => h.sup === 'vershina')?.article;
  if (fourArt || verArt) {
    console.log(
      `fourtochki CAE: ${fourArt ?? '-'} | vershina CAE: ${verArt ?? '-'} | match: ${fourArt && verArt && fourArt === verArt}`
    );
  }
}

console.log('\nDone.');