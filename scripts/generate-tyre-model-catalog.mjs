/**
 * Одноразовая генерация yokohama/summer.js из scripts/yokohama-summer-canonical-draft.json
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const draft = JSON.parse(
  fs.readFileSync(path.join(root, 'scripts/yokohama-summer-canonical-draft.json'), 'utf8')
);

const outDir = path.join(root, 'src/services/suppliers/shared/tyreModelCatalog/yokohama');
fs.mkdirSync(outDir, { recursive: true });

const lines = [
  '/** Yokohama, лето (`season === "s"`). */',
  '',
  '/** @type {import("../catalogEntry.js").TyreModelCatalogEntry[]} */',
  'export const YOKOHAMA_SUMMER_TYRE_MODELS = [',
];

for (const m of draft.models) {
  const key = m.display.trim().replace(/\s+/g, ' ').toLowerCase();
  const displayFold = key;
  const aliases = [
    ...new Set(
      m.aliases.filter(
        (a) => a.trim().replace(/\s+/g, ' ').toLowerCase() !== displayFold
      )
    ),
  ];
  lines.push(
    `  { key: ${JSON.stringify(key)}, display: ${JSON.stringify(m.display)}, aliases: ${JSON.stringify(aliases)} },`
  );
}
lines.push('];', '');

fs.writeFileSync(path.join(outDir, 'summer.js'), lines.join('\n'));
console.log('Wrote', draft.models.length, 'entries');