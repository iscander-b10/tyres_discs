/**
 * Уникальные сырые model/модель из прайсов (до resolveCanonicalTyreModel).
 * argv: brandDisplay season(s|w)
 */

import { resolveCanonicalBrand } from '../../src/services/suppliers/shared/brandCanonical.js';
import {
  SUPPLIER_LOAD_ORDER,
  fetchSupplierRaw,
  getSupplierLabel,
} from '../../yandex/catalog-sync/src/suppliers/loadAll.js';

function isSummerSemisotnov(tyre) {
  return String(tyre.Лето ?? '').includes('Да');
}

function isSummerFourtochki(tyre) {
  return tyre.season !== 'Зимняя';
}

function isSummerShinasu(tyre) {
  return !String(tyre['Сезонность'] ?? '').toLowerCase().includes('зим');
}

function isSummerVershina(tyre) {
  return tyre.season !== 'Зимние';
}

function isSummerShinservice(tyre) {
  return tyre.season === 's';
}

function addCount(map, value) {
  const name = value == null || value === '' ? '(пусто)' : String(value);
  map.set(name, (map.get(name) || 0) + 1);
}

function collectSemisotnov(rawTyres, brand, season) {
  const tyres = rawTyres?.Выгрузка_Шины?.Шина;
  if (!Array.isArray(tyres)) return new Map();
  const counts = new Map();
  for (const tyre of tyres) {
    if (resolveCanonicalBrand(tyre.Бренд).display !== brand) continue;
    const summer = isSummerSemisotnov(tyre);
    if (season === 's' && !summer) continue;
    if (season === 'w' && summer) continue;
    addCount(counts, tyre.Модель);
  }
  return counts;
}

function collectShinservice(rawTyres, brand, season) {
  const tyres = rawTyres?.tyre;
  if (!Array.isArray(tyres)) return new Map();
  const counts = new Map();
  for (const tyre of tyres) {
    if (resolveCanonicalBrand(tyre.brand).display !== brand) continue;
    if (season === 's' && !isSummerShinservice(tyre)) continue;
    if (season === 'w' && isSummerShinservice(tyre)) continue;
    addCount(counts, tyre.model);
  }
  return counts;
}

function collectFourtochki(rawTyres, brand, season) {
  const tyres = rawTyres?.tires;
  if (!Array.isArray(tyres)) return new Map();
  const counts = new Map();
  for (const tyre of tyres) {
    if (resolveCanonicalBrand(tyre.brand).display !== brand) continue;
    if (season === 's' && !isSummerFourtochki(tyre)) continue;
    if (season === 'w' && isSummerFourtochki(tyre)) continue;
    addCount(counts, tyre.model);
  }
  return counts;
}

function collectShinasu(rows, brand, season) {
  if (!Array.isArray(rows)) return new Map();
  const counts = new Map();
  for (const row of rows) {
    if (row['Группа'] !== 'Легковые шины') continue;
    if (resolveCanonicalBrand(row['Бренд']).display !== brand) continue;
    if (season === 's' && !isSummerShinasu(row)) continue;
    if (season === 'w' && isSummerShinasu(row)) continue;
    addCount(counts, row['Модель']);
  }
  return counts;
}

function collectVershina(rawTyres, brand, season) {
  const tyres = rawTyres?.data?.tyres;
  if (!Array.isArray(tyres)) return new Map();
  const counts = new Map();
  for (const tyre of tyres) {
    if (resolveCanonicalBrand(tyre.brand).display !== brand) continue;
    if (season === 's' && !isSummerVershina(tyre)) continue;
    if (season === 'w' && isSummerVershina(tyre)) continue;
    addCount(counts, tyre.model);
  }
  return counts;
}

function mapToModels(counts) {
  return [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }))
    .map(([name, positions]) => ({ name, positions }));
}

const collectors = {
  shinservice: ({ rawTyres }, brand, season) =>
    collectShinservice(rawTyres, brand, season),
  semisotnov: ({ rawTyres }, brand, season) =>
    collectSemisotnov(rawTyres, brand, season),
  fourtochki: ({ rawTyres }, brand, season) =>
    collectFourtochki(rawTyres, brand, season),
  shinasu: ({ rawTyres }, brand, season) => collectShinasu(rawTyres, brand, season),
  vershina: ({ rawTyres }, brand, season) =>
    collectVershina(rawTyres, brand, season),
};

async function main() {
  const brand = process.argv[2] || 'Yokohama';
  const season = process.argv[3] || 's';
  const out = { brand, season, source: 'raw', suppliers: {} };

  for (const key of SUPPLIER_LOAD_ORDER) {
    try {
      const raw = await fetchSupplierRaw(key);
      const counts = collectors[key](raw, brand, season);
      const models = mapToModels(counts);
      out.suppliers[key] = {
        label: getSupplierLabel(key),
        uniqueModels: models.length,
        totalPositions: models.reduce((sum, m) => sum + m.positions, 0),
        models,
      };
    } catch (reason) {
      out.suppliers[key] = {
        label: getSupplierLabel(key),
        error: String(reason?.message || reason),
      };
    }
  }

  console.log(JSON.stringify(out, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});