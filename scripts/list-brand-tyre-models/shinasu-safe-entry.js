/**
 * ШинаСу: те же поля, что transformTyres, без падения на пустой Сезонности.
 * argv: brandDisplay season(s|w)
 */

import { resolveCanonicalBrand } from '../../src/services/suppliers/shared/brandCanonical.js';
import { normalizeModelText } from '../../src/services/suppliers/shared/deriveModel.js';
import { resolveCanonicalTyreModel } from '../../src/services/suppliers/shared/modelCanonical.js';
import { fetchSupplierRaw } from '../../yandex/catalog-sync/src/suppliers/loadAll.js';

function parseSeasonSafe(seasonStr) {
  if (seasonStr == null || String(seasonStr).trim() === '') return null;
  return String(seasonStr).includes('зим') ? 'w' : 's';
}

async function main() {
  const brand = process.argv[2] || 'Yokohama';
  const season = process.argv[3] || 'w';
  const { rawTyres: rows } = await fetchSupplierRaw('shinasu');
  if (!Array.isArray(rows)) {
    throw new Error('ШинаСу: raw не массив');
  }

  const counts = new Map();
  let passenger = 0;
  let skippedNoSeason = 0;
  let matched = 0;

  for (const row of rows) {
    const group = String(row['Номенклатурная группа'] || '').trim();
    const code = String(row['Код'] || '').trim();
    if (group !== 'Легковые шины' || !code) continue;
    passenger += 1;

    const parsedSeason = parseSeasonSafe(row['Сезонность']);
    if (parsedSeason == null) {
      skippedNoSeason += 1;
      continue;
    }

    const normalizedBrand = resolveCanonicalBrand(row['Бренд']).display;
    if (normalizedBrand !== brand || parsedSeason !== season) continue;

    matched += 1;
    const model = resolveCanonicalTyreModel(normalizeModelText(row['Модель']), {
      brand: normalizedBrand,
      season: parsedSeason,
    }).display;
    const name = model == null || model === '' ? '(пусто)' : String(model);
    counts.set(name, (counts.get(name) || 0) + 1);
  }

  const models = [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }))
    .map(([name, positions]) => ({ name, positions }));

  console.log(
    JSON.stringify(
      {
        brand,
        season,
        supplier: 'shinasu',
        note: 'transformTyres падает на пустой Сезонности; здесь те же поля, битые строки пропущены',
        passengerRows: passenger,
        skippedNoSeason,
        uniqueModels: models.length,
        totalPositions: matched,
        models,
      },
      null,
      2
    )
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
