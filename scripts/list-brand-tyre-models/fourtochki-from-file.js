/**
 * argv: path-to-fourtochki.json [brand] [season]
 */

import fs from 'node:fs';
import { transformTyres } from '../../src/services/suppliers/4tochki/transformers.js';

async function main() {
  const filePath = process.argv[2];
  const brand = process.argv[3] || 'Ikon';
  const season = process.argv[4] || 's';

  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const items = transformTyres(raw, 'ElistaIvanor');

  const counts = new Map();
  const rawBrands = new Set();

  for (const tyre of items) {
    if (tyre.brand !== brand || tyre.season !== season) continue;
    const name =
      tyre.model == null || tyre.model === '' ? '(пусто)' : String(tyre.model);
    counts.set(name, (counts.get(name) || 0) + 1);
  }

  for (const tyre of raw.tires || []) {
    const b = String(tyre.brand ?? '').trim();
    if (/ikon/i.test(b)) rawBrands.add(b);
  }

  const models = [...counts.entries()]
    .sort((a, b) => a[0].localeCompare(b[0], 'en', { sensitivity: 'base' }))
    .map(([name, positions]) => ({ name, positions }));

  console.log(
    JSON.stringify(
      {
        source: filePath,
        brand,
        season,
        rawBrandSpellings: [...rawBrands].sort(),
        uniqueModels: models.length,
        totalPositions: models.reduce((sum, m) => sum + m.positions, 0),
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