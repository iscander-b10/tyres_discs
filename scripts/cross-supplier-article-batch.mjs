/**
 * Batch cross-supplier manufacturer-article study (raw upstream).
 *
 * Finds tyre/disc groups that share a manufacturer code (CAE / brandSku / …)
 * across multiple suppliers, then prints a curated sample (~10–15 each).
 *
 * Usage: node scripts/cross-supplier-article-batch.mjs
 *        node scripts/cross-supplier-article-batch.mjs --json reports/cross-supplier-articles.json
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { fetchJson, fetchXmlJson, fetchExcelRows, envUrl } from '../yandex/catalog-sync/src/suppliers/fetch.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

function loadEnv() {
  const parseEnvFile = (filePath) => {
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
  };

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
}

loadEnv();
if (!process.env.UPSTREAM_TIMEOUT_MS) {
  process.env.UPSTREAM_TIMEOUT_MS = '180000';
}

async function withRetry(label, fn, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      console.error(`[retry ${i}/${attempts}] ${label}: ${err.message}`);
      if (i < attempts) await new Promise((r) => setTimeout(r, 2000 * i));
    }
  }
  throw lastErr;
}

const normBrand = (b) =>
  String(b ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/tyres$/i, '')
    .trim();

const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

function parseShinasuMfg(articlesRaw) {
  const parts = String(articlesRaw ?? '')
    .split(/[;,]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const letterCode = parts.find((p) => /[a-z]/i.test(p) && p.length >= 4);
  return letterCode ? letterCode.toUpperCase() : parts[0] || null;
}

function normalizeMfg(value) {
  const s = String(value ?? '').trim();
  if (!s) return null;
  return s.toUpperCase();
}

/** Manufacturer / CAE-style code per supplier row (raw). */
function extractArticles(supplier, row, category) {
  if (category === 'tyre') {
    if (supplier === 'shinservice') {
      return {
        internal: String(row.sku ?? ''),
        mfg: normalizeMfg(row.brandSku),
        gtin: String(row.gtin ?? '').trim() || null,
      };
    }
    if (supplier === 'fourtochki' || supplier === 'vershina') {
      return {
        internal: String(row.cae ?? ''),
        mfg: normalizeMfg(row.cae),
        gtin: supplier === 'fourtochki' ? String(row.gtin ?? '').trim() || null : null,
      };
    }
    if (supplier === 'semisotnov') {
      return {
        internal: String(row.Код ?? ''),
        mfg: normalizeMfg(row.КодПроизводителя),
        gtin: null,
      };
    }
    if (supplier === 'shinasu') {
      return {
        internal: String(row['Код'] ?? ''),
        mfg: normalizeMfg(parseShinasuMfg(row['Артикулы'])),
        gtin: null,
      };
    }
  }

  if (category === 'disc') {
    if (supplier === 'shinservice') {
      return {
        internal: String(row.sku ?? ''),
        mfg: normalizeMfg(row.brandSku),
        gtin: null,
      };
    }
    if (supplier === 'fourtochki' || supplier === 'vershina') {
      return {
        internal: String(row.cae ?? ''),
        mfg: normalizeMfg(row.cae),
        gtin: null,
      };
    }
    if (supplier === 'semisotnov') {
      return {
        internal: String(row.Код ?? ''),
        mfg: normalizeMfg(row.КодПроизводителя ?? row.Код),
        gtin: null,
      };
    }
    if (supplier === 'shinasu') {
      return {
        internal: String(row['Код'] ?? ''),
        mfg: normalizeMfg(parseShinasuMfg(row['Артикулы'])),
        gtin: null,
      };
    }
  }

  return { internal: '', mfg: null, gtin: null };
}

function tyreSizeKey(supplier, row) {
  if (supplier === 'shinservice') {
    return `${num(row.width)}|${num(row.profile)}|${parseInt(String(row.diameter).replace(/\D/g, ''), 10)}`;
  }
  if (supplier === 'fourtochki' || supplier === 'vershina') {
    return `${num(row.width)}|${num(row.height)}|${parseInt(String(row.diameter).replace(/\D/g, ''), 10)}`;
  }
  if (supplier === 'semisotnov') {
    const m = String(row.Типоразмер ?? '').match(/(\d{3})\s*\/\s*(\d{2})\s*r\s*(\d+)/i);
    if (m) return `${m[1]}|${m[2]}|${m[3]}`;
    return String(row.Типоразмер ?? '');
  }
  if (supplier === 'shinasu') {
    return `${num(row['Ширина'])}|${num(row['Высота'])}|${num(row['Диаметр'])}`;
  }
  return '';
}

function tyreMeta(supplier, row) {
  if (supplier === 'shinservice') {
    return {
      brand: row.brand,
      model: row.model,
      label: `${row.width}/${row.profile}${row.diameter}`,
      load: `${row.loadIndex}${row.speedIndex}`,
    };
  }
  if (supplier === 'fourtochki' || supplier === 'vershina') {
    return {
      brand: row.brand,
      model: row.model,
      label: `${row.width}/${row.height}R${row.diameter}`,
      load: row.load_speed_index || `${row.load_index}${row.speed_index}`,
    };
  }
  if (supplier === 'semisotnov') {
    return {
      brand: row.Бренд,
      model: row.Модель,
      label: row.Типоразмер,
      load: `${row.Макс_нагрузка ?? ''}${row.Макс_скорость ?? ''}`,
    };
  }
  if (supplier === 'shinasu') {
    return {
      brand: row['Бренд'],
      model: row['Модель'],
      label: `${row['Ширина']}/${row['Высота']}R${row['Диаметр']}`,
      load: `${row['Индекс нагрузки']}/${row['Индекс скорости']}`,
    };
  }
  return { brand: '', model: '', label: '', load: '' };
}

function discSizeKey(supplier, row) {
  if (supplier === 'shinservice') {
    return `${row.pn}x${row.pcd}|${num(row.et)}|${num(row.cb)}|${parseDiscDiam(row.diameter)}|${num(parseDiscWidth(row.diameter))}`;
  }
  if (supplier === 'fourtochki') {
    return `${row.bolts_count}x${row.bolts_spacing}|${num(row.et)}|${num(row.dia)}|${num(row.diameter)}|${num(row.width)}`;
  }
  if (supplier === 'vershina') {
    return `${row.rims_count_bolt}x${row.rims_distance_bolt}|${num(row.rims_et)}|${num(row.rims_hub)}|${num(row.rims_height)}|${num(row.rims_width)}`;
  }
  if (supplier === 'semisotnov') {
    return `${row.Болт_количество}x${row.PCD}|${num(row.ET)}|${num(row.DIA)}|${parseInt(String(row.Диаметр).replace(/\D/g, ''), 10)}|${num(row.Ширина)}`;
  }
  if (supplier === 'shinasu') {
    return `${row['PCD']}|${num(row['ET'])}|${num(row['DIA'])}|${num(row['Диаметр'])}|${num(row['Ширина'])}`;
  }
  return '';
}

function parseDiscDiam(s) {
  const m = String(s ?? '').match(/^(\d+)/);
  return m ? num(m[1]) : null;
}
function parseDiscWidth(s) {
  const m = String(s ?? '').match(/\/\s*([\d.]+)/);
  return m ? num(m[1]) : null;
}

function discMeta(supplier, row) {
  if (supplier === 'shinservice') {
    const { diameter: dd, width: ww } = { diameter: parseDiscDiam(row.diameter), width: parseDiscWidth(row.diameter) };
    return {
      brand: row.brand,
      model: row.model,
      label: `R${dd} ${ww}J ${row.pn}x${row.pcd} ET${row.et}`,
      diskType: String(row.type ?? '').split('/')[0]?.trim() || '',
    };
  }
  if (supplier === 'fourtochki') {
    return {
      brand: row.brand,
      model: row.model,
      label: `R${row.diameter} ${row.width}J ${row.bolts_count}x${row.bolts_spacing} ET${row.et}`,
      diskType: row.rim_type || '',
    };
  }
  if (supplier === 'vershina') {
    return {
      brand: row.brand,
      model: row.model,
      label: `R${row.rims_height} ${row.rims_width}J ${row.rims_count_bolt}x${row.rims_distance_bolt} ET${row.rims_et}`,
      diskType: row.rims_type || '',
    };
  }
  if (supplier === 'semisotnov') {
    return {
      brand: row.Бренд,
      model: row.Модель,
      label: `R${row.Диаметр} ${row.Ширина}J ${row.Болт_количество}x${row.PCD} ET${row.ET}`,
      diskType: row.Тип || '',
    };
  }
  if (supplier === 'shinasu') {
    return {
      brand: row['Бренд'],
      model: row['Модель'],
      label: `R${row['Диаметр']} ${row['Ширина']}J PCD${row['PCD']} ET${row['ET']}`,
      diskType: row['Тип диска'] || '',
    };
  }
  return { brand: '', model: '', label: '', diskType: '' };
}

function recordFrom(supplier, row, category) {
  const articles = extractArticles(supplier, row, category);
  const meta = category === 'tyre' ? tyreMeta(supplier, row) : discMeta(supplier, row);
  const sizeKey = category === 'tyre' ? tyreSizeKey(supplier, row) : discSizeKey(supplier, row);
  return {
    supplier,
    category,
    ...articles,
    ...meta,
    sizeKey,
    brandNorm: normBrand(meta.brand),
  };
}

function isUsefulMfg(mfg) {
  if (!mfg) return false;
  if (mfg.length < 4) return false;
  // skip pure internal numeric-only codes as group key
  if (/^\d{5,}$/.test(mfg)) return false;
  return true;
}

function normModel(m) {
  return String(m ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function buildMfgGroups(records) {
  const byMfg = new Map();
  for (const r of records) {
    if (!isUsefulMfg(r.mfg)) continue;
    if (!byMfg.has(r.mfg)) byMfg.set(r.mfg, []);
    byMfg.get(r.mfg).push(r);
  }

  const groups = [];
  for (const [mfg, rows] of byMfg) {
    const suppliers = [...new Set(rows.map((r) => r.supplier))];
    const sizeKeys = [...new Set(rows.map((r) => r.sizeKey))];
    if (suppliers.length < 3) continue;
    if (sizeKeys.length !== 1) continue;

    const internals = Object.fromEntries(rows.map((r) => [r.supplier, r.internal]));
    const brands = [...new Set(rows.map((r) => r.brandNorm))];

    groups.push({
      groupKey: mfg,
      mfg,
      supplierCount: suppliers.length,
      suppliers,
      sizeKey: sizeKeys[0],
      brands,
      sampleBrand: rows[0].brand,
      sampleModel: rows[0].model,
      sampleLabel: rows[0].label,
      brandNorm: rows[0].brandNorm,
      internals,
      rows: rows.map(({ supplier, internal, mfg: m, brand, model, label, gtin }) => ({
        supplier,
        internal,
        mfg: m,
        brand,
        model,
        label,
        gtin,
      })),
      allSameMfgValue: rows.every((row) => row.mfg === mfg),
      matchMode: 'shared_mfg_code',
    });
  }

  groups.sort((a, b) => b.supplierCount - a.supplierCount);
  return groups;
}

function buildDiscFingerprintGroups(records) {
  const byFp = new Map();
  for (const r of records) {
    const fp = `${r.brandNorm}|${normModel(r.model)}|${r.sizeKey}`;
    if (!byFp.has(fp)) byFp.set(fp, []);
    byFp.get(fp).push(r);
  }

  const groups = [];
  for (const [fp, rows] of byFp) {
    const suppliers = [...new Set(rows.map((r) => r.supplier))];
    if (suppliers.length < 2) continue;

    const mfgValues = rows.map((r) => r.mfg).filter(Boolean);
    const uniqMfg = [...new Set(mfgValues)];
    const commonMfg =
      uniqMfg.length === 1
        ? uniqMfg[0]
        : uniqMfg.find((code) => mfgValues.filter((v) => v === code).length >= 2) || null;

    groups.push({
      groupKey: fp,
      mfg: commonMfg,
      supplierCount: suppliers.length,
      suppliers,
      sizeKey: rows[0].sizeKey,
      brands: [...new Set(rows.map((r) => r.brandNorm))],
      sampleBrand: rows[0].brand,
      sampleModel: rows[0].model,
      sampleLabel: rows[0].label,
      brandNorm: rows[0].brandNorm,
      internals: Object.fromEntries(rows.map((r) => [r.supplier, r.internal])),
      rows: rows.map(({ supplier, internal, mfg: m, brand, model, label }) => ({
        supplier,
        internal,
        mfg: m,
        brand,
        model,
        label,
      })),
      allSameMfgValue: commonMfg != null && rows.every((row) => row.mfg === commonMfg),
      matchMode: 'geometry_fingerprint',
      distinctMfgCodes: uniqMfg,
    });
  }

  groups.sort((a, b) => {
    if (a.allSameMfgValue !== b.allSameMfgValue) return a.allSameMfgValue ? -1 : 1;
    return b.supplierCount - a.supplierCount;
  });
  return groups;
}

function buildGroups(records, category) {
  if (category === 'disc') {
    const byMfg = buildMfgGroups(records.filter((r) => r.mfg && String(r.mfg).length >= 4));
    const byFp = buildDiscFingerprintGroups(records);
    const seen = new Set();
    const merged = [];
    for (const g of [...byMfg, ...byFp]) {
      const key = `${g.matchMode}:${g.groupKey}`;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(g);
    }
    return merged;
  }
  return buildMfgGroups(records);
}

function pickDiverse(groups, limit, category) {
  const picked = [];
  const usedBrand = new Set();
  const usedMfg = new Set();

  const brandPriority = (g) => {
    const b = `${g.brandNorm || g.brands[0] || ''}`;
    if (/yokohama|йокогама/i.test(b)) return 0;
    if (/ikon|икон/i.test(b)) return 1;
    if (/linglong|triangle|sailun|hifly|nankang|double coin|goodride|kenda|westlake|marshal/i.test(b)) return 2;
    if (/кама|nokian|michelin|bridgestone|goodyear/i.test(b)) return 3;
    return 4;
  };

  const score = (g) => [g.supplierCount, -brandPriority(g)];

  const sorted = [...groups].sort((a, b) => {
    const sa = score(a);
    const sb = score(b);
    for (let i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return sb[i] - sa[i];
    }
    return 0;
  });

  for (const g of sorted) {
    if (picked.length >= limit) break;
    if (usedMfg.has(g.mfg)) continue;
    const brandKey = g.brands[0] || '';
    if (picked.length < limit - 3 && usedBrand.has(brandKey) && picked.length > 0) continue;
    picked.push(g);
    usedMfg.add(g.mfg);
    usedBrand.add(brandKey);
  }

  if (picked.length < limit) {
    for (const g of sorted) {
      if (picked.length >= limit) break;
      if (usedMfg.has(g.mfg)) continue;
      picked.push(g);
      usedMfg.add(g.mfg);
    }
  }

  return picked;
}

function pickDiscDiverse(groups, limit) {
  const picked = [];
  const usedKey = new Set();
  let stamped = 0;
  let alloy = 0;
  let withSharedMfg = 0;

  const isStamped = (g) =>
    /штамп|steel|сталь|скад|trebl|stam/i.test(
      `${g.sampleModel} ${g.sampleBrand} ${g.rows.map((r) => r.model).join(' ')}`
    );

  const sorted = [...groups].sort((a, b) => {
    if (a.allSameMfgValue !== b.allSameMfgValue) return a.allSameMfgValue ? -1 : 1;
    if (a.matchMode === 'shared_mfg_code' && b.matchMode !== 'shared_mfg_code') return -1;
    return b.supplierCount - a.supplierCount;
  });

  const tryPick = (g) => {
    if (picked.length >= limit) return;
    const key = g.groupKey;
    if (usedKey.has(key)) return;
    if (g.allSameMfgValue && withSharedMfg >= 4) return;
    if (isStamped(g) && stamped >= 5) return;
    if (!isStamped(g) && alloy >= 10) return;
    picked.push(g);
    usedKey.add(key);
    if (g.allSameMfgValue) withSharedMfg += 1;
    if (isStamped(g)) stamped += 1;
    else alloy += 1;
  };

  for (const g of sorted) tryPick(g);
  for (const g of sorted) {
    if (picked.length >= limit) break;
    tryPick(g);
  }

  return picked;
}

async function loadAllTyres() {
  const out = [];
  console.error('Loading tyres…');
  const ss = await withRetry('shinservice tyres', () =>
    fetchJson(envUrl('SHINSERVICE_TYRES_URL', 'REACT_APP_SHINSERVICE_TYRES_URL'))
  );
  for (const t of ss.tyre || []) out.push(recordFrom('shinservice', t, 'tyre'));

  const four = await withRetry('fourtochki json', () =>
    fetchJson(envUrl('FOURTOCHKI_TYRES_URL', 'REACT_APP_4TOCHKI_TYRES_URL'))
  );
  for (const t of four.tires || []) out.push(recordFrom('fourtochki', t, 'tyre'));

  const ver = await withRetry('vershina tyres', () =>
    fetchXmlJson(envUrl('VERSHINA_TYRES_URL', 'REACT_APP_VERSHINA_TYRES_URL'))
  );
  let vlist = ver.data?.tyres || [];
  if (!Array.isArray(vlist)) vlist = vlist ? [vlist] : [];
  for (const t of vlist) out.push(recordFrom('vershina', t, 'tyre'));

  const semi = await withRetry('semisotnov tyres', () =>
    fetchXmlJson(envUrl('SEMISOTNOV_TYRES_URL', 'REACT_APP_SEMISOTNOV_TYRES_URL'))
  );
  let slist = semi?.Выгрузка_Шины?.Шина;
  if (slist && !Array.isArray(slist)) slist = [slist];
  for (const t of slist || []) out.push(recordFrom('semisotnov', t, 'tyre'));

  const xls = await withRetry('shinasu xlsx', () =>
    fetchExcelRows(envUrl('SHINASU_URL', 'REACT_APP_SHINASU_URL'))
  );
  for (const row of xls) {
    if (String(row['Номенклатурная группа'] || '').trim() !== 'Легковые шины') continue;
    if (!String(row['Код'] || '').trim()) continue;
    out.push(recordFrom('shinasu', row, 'tyre'));
  }
  return out;
}

async function loadAllDiscs() {
  const out = [];
  console.error('Loading discs…');
  const ssD = await withRetry('shinservice discs', () =>
    fetchJson(envUrl('SHINSERVICE_DISCS_URL', 'REACT_APP_SHINSERVICE_DISCS_URL'))
  );
  for (const d of ssD.disk || []) out.push(recordFrom('shinservice', d, 'disc'));

  const four = await withRetry('fourtochki json', () =>
    fetchJson(envUrl('FOURTOCHKI_TYRES_URL', 'REACT_APP_4TOCHKI_TYRES_URL'))
  );
  for (const d of four.rims || []) out.push(recordFrom('fourtochki', d, 'disc'));

  const ver = await withRetry('vershina discs', () =>
    fetchXmlJson(envUrl('VERSHINA_DISCS_URL', 'REACT_APP_VERSHINA_DISCS_URL'))
  );
  let vlist = ver.data?.rims || [];
  if (!Array.isArray(vlist)) vlist = vlist ? [vlist] : [];
  for (const d of vlist) out.push(recordFrom('vershina', d, 'disc'));

  const semi = await withRetry('semisotnov discs', () =>
    fetchXmlJson(envUrl('SEMISOTNOV_DISCS_URL', 'REACT_APP_SEMISOTNOV_DISCS_URL'))
  );
  let slist = semi?.Выгрузка_Диски?.Диск;
  if (slist && !Array.isArray(slist)) slist = [slist];
  for (const d of slist || []) out.push(recordFrom('semisotnov', d, 'disc'));

  const xls = await withRetry('shinasu xlsx discs', () =>
    fetchExcelRows(envUrl('SHINASU_URL', 'REACT_APP_SHINASU_URL'))
  );
  for (const row of xls) {
    if (String(row['Номенклатурная группа'] || '').trim() !== 'Диски') continue;
    if (!String(row['Код'] || '').trim()) continue;
    out.push(recordFrom('shinasu', row, 'disc'));
  }
  return out;
}

function summarizeReport(tyreSample, discSample, tyreGroups, discGroups) {
  const allMfgMatch = (g) =>
    Boolean(g.mfg) &&
    g.rows.every((r) => r.mfg === g.mfg) &&
    new Set(g.rows.map((r) => r.mfg)).size === 1;

  const tyreStats = {
    totalGroups3Plus: tyreGroups.length,
    groups5: tyreGroups.filter((g) => g.supplierCount === 5).length,
    groups4: tyreGroups.filter((g) => g.supplierCount === 4).length,
  };
  const discStats = {
    totalGroups: discGroups.length,
    groups3Plus: discGroups.filter((g) => g.supplierCount >= 3).length,
    groupsWithSharedMfg: discGroups.filter((g) => g.allSameMfgValue).length,
    groups5: discGroups.filter((g) => g.supplierCount === 5).length,
    groups4: discGroups.filter((g) => g.supplierCount === 4).length,
  };

  return {
    generatedAt: new Date().toISOString(),
    tyreStats,
    discStats,
    tyreSample: tyreSample.map((g) => ({
      mfg: g.mfg,
      suppliers: g.suppliers,
      supplierCount: g.supplierCount,
      product: `${g.sampleBrand} ${g.sampleModel} ${g.sampleLabel}`,
      internals: g.internals,
      perSupplier: g.rows,
      allSameMfgValue: allMfgMatch(g),
    })),
    discSample: discSample.map((g) => ({
      mfg: g.mfg,
      matchMode: g.matchMode,
      distinctMfgCodes: g.distinctMfgCodes,
      suppliers: g.suppliers,
      supplierCount: g.supplierCount,
      product: `${g.sampleBrand} ${g.sampleModel} ${g.sampleLabel}`,
      internals: g.internals,
      perSupplier: g.rows,
      allSameMfgValue: g.allSameMfgValue,
    })),
  };
}

function printTable(report) {
  const printSection = (title, items) => {
    console.log(`\n${'='.repeat(72)}\n${title}\n${'='.repeat(72)}`);
    items.forEach((g, i) => {
      console.log(
        `\n${i + 1}. ${g.product}\n   mfg=${g.mfg ?? '—'} | suppliers ${g.supplierCount}/5: ${g.suppliers.join(', ')}`
      );
      if (g.matchMode) console.log(`   mode: ${g.matchMode}`);
      if (g.distinctMfgCodes?.length) {
        console.log(`   distinct mfg codes: ${g.distinctMfgCodes.join(' | ')}`);
      }
      console.log(`   same mfg string everywhere: ${g.allSameMfgValue ? 'YES' : 'NO'}`);
      for (const r of g.perSupplier) {
        console.log(
          `   - ${r.supplier}: internal=${r.internal} mfg=${r.mfg}${r.gtin ? ` gtin=${r.gtin}` : ''}`
        );
      }
    });
  };

  console.log('\nTyre pool:', JSON.stringify(report.tyreStats));
  console.log('Disc pool:', JSON.stringify(report.discStats));
  printSection(`TYRES — sample ${report.tyreSample.length}`, report.tyreSample);
  printSection(`DISCS — sample ${report.discSample.length}`, report.discSample);
}

const TYRE_LIMIT = 12;
const DISC_LIMIT = 12;

const tyres = await loadAllTyres();
const discs = await loadAllDiscs();
console.error(`Parsed ${tyres.length} tyres, ${discs.length} discs`);

const tyreGroups = buildGroups(tyres, 'tyre');
const discGroups = buildGroups(discs, 'disc');
console.error(
  `Groups: tyres ${tyreGroups.length} (3+ suppliers), discs ${discGroups.length} (2+ fingerprint or 3+ mfg)`
);

const tyreSample = pickDiverse(tyreGroups, TYRE_LIMIT, 'tyre');
const discSample = pickDiscDiverse(discGroups, DISC_LIMIT);

const report = summarizeReport(tyreSample, discSample, tyreGroups, discGroups);
printTable(report);

const jsonIdx = process.argv.indexOf('--json');
if (jsonIdx !== -1) {
  const outPath = path.resolve(process.argv[jsonIdx + 1] || 'reports/cross-supplier-articles.json');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2), 'utf8');
  console.error(`Wrote ${outPath}`);
}