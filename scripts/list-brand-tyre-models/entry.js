/**
 * Уникальные model после transform, по поставщикам.
 * argv: brandDisplay season(s|w) [spikes:true|false|null]
 */

import {
  getSupplierLabel,
  loadAllSuppliersData,
} from '../../yandex/catalog-sync/src/suppliers/loadAll.js';

async function main() {
  const brand = process.argv[2] || 'Ikon';
  const season = process.argv[3] || 's';
  const spikesArg = process.argv[4];

  /** @type {boolean | null | undefined} */
  let spikesFilter;
  if (spikesArg === 'true' || spikesArg === 'yes') spikesFilter = true;
  else if (spikesArg === 'false' || spikesArg === 'no') spikesFilter = false;
  else if (spikesArg === 'any' || spikesArg === 'null') spikesFilter = null;

  const results = await loadAllSuppliersData('ElistaIvanor');
  const out = { brand, season, spikes: spikesFilter ?? 'any', suppliers: {} };

  for (const row of results) {
    if (row.status !== 'rejected') {
      const counts = new Map();
      for (const tyre of row.value.tyres) {
        if (tyre.brand !== brand) continue;
        if (tyre.season !== season) continue;
        if (spikesFilter === true && tyre.spikes !== true) continue;
        if (spikesFilter === false && tyre.spikes !== false) continue;

        const name =
          tyre.model == null || tyre.model === '' ? '(пусто)' : String(tyre.model);
        counts.set(name, (counts.get(name) || 0) + 1);
      }

      const models = [...counts.entries()]
        .sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }))
        .map(([name, positions]) => ({ name, positions }));

      out.suppliers[row.key] = {
        label: row.value.label,
        uniqueModels: models.length,
        totalPositions: models.reduce((sum, m) => sum + m.positions, 0),
        models,
      };
      continue;
    }

    out.suppliers[row.key] = {
      label: getSupplierLabel(row.key),
      error: String(row.reason?.message || row.reason),
    };
  }

  console.log(JSON.stringify(out, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});