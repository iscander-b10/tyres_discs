import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(
  path.join(root, 'src/services/suppliers/shared/modelCanonical.js'),
  'utf8'
);
const summerMatch = src.match(
  /export const IKON_SUMMER_TYRE_MODELS = \[([\s\S]*?)\n\];/
);
const winterMatch = src.match(
  /export const IKON_WINTER_TYRE_MODELS = \[([\s\S]*?)\n\];/
);
if (!summerMatch || !winterMatch) {
  throw new Error('Could not parse Ikon catalogs from modelCanonical.js');
}
const dir = path.join(root, 'src/services/suppliers/shared/tyreModelCatalog/ikon');
fs.mkdirSync(dir, { recursive: true });

function write(name, comment, body) {
  const lines = [
    `/** ${comment} */`,
    '',
    "/** @type {import('../catalogEntry.js').TyreModelCatalogEntry[]} */",
    `export const ${name} = [`,
    body,
    '];',
    '',
  ];
  fs.writeFileSync(path.join(dir, name === 'IKON_SUMMER_TYRE_MODELS' ? 'summer.js' : 'winter.js'), lines.join('\n'));
}

write('IKON_SUMMER_TYRE_MODELS', 'Ikon, лето (`season === "s"`).', summerMatch[1]);
write('IKON_WINTER_TYRE_MODELS', 'Ikon, зима (`season === "w"`).', winterMatch[1]);
console.log('split ikon ok');