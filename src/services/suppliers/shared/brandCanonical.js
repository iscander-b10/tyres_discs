/**
 * Канон бренда для каталога и маржи.
 * Импортируют supplier transformers; catalog-sync бандлит этот файл вместе с ними.
 * Модуль без импортов: локальный отчёт неизвестных брендов читает его как ESM.
 *
 * display совпадает со строками russianBrands / importBrands в src/config/stores.js,
 * когда бренд есть в профиле маржи. Поиск: trim, схлопнутые пробелы, без регистра.
 * В aliases только другое написание, не второй регистр того же слова.
 */

export const BRAND_CANON = [
  { key: 'kama', display: 'Кама', aliases: ['KAMA', 'Кама Евро'] },
  { key: 'viatti', display: 'Viatti', aliases: [] },
  { key: 'tunga', display: 'Tunga', aliases: [] },
  { key: 'cordiant', display: 'Cordiant', aliases: [] },
  { key: 'belshina', display: 'Belshina', aliases: ['БЕЛШИНА'] },
  { key: 'voltyre', display: 'Voltyre', aliases: ['Волтаир'] },
  { key: 'altaishina', display: 'Алтайшина', aliases: ['АШК', 'Алтай'] },
  { key: 'kirovskiy shz', display: 'Кировский ШЗ', aliases: [] },
  { key: 'rosava', display: 'Rosava', aliases: [] },

  { key: 'ikon', display: 'Ikon', aliases: ['IKON TYRES'] },
  { key: 'pirelli', display: 'Pirelli', aliases: [] },
  { key: 'formula', display: 'Formula', aliases: ['Pirelli Formula'] },
  { key: 'gislaved', display: 'Gislaved', aliases: [] },
  { key: 'nokian tyres', display: 'Nokian Tyres', aliases: [] },
  { key: 'torero', display: 'Torero', aliases: [] },
  { key: 'kumho', display: 'Kumho', aliases: [] },
  { key: 'hankook', display: 'Hankook', aliases: [] },
  { key: 'michelin', display: 'Michelin', aliases: [] },
  { key: 'bridgestone', display: 'Bridgestone', aliases: [] },
  { key: 'continental', display: 'Continental', aliases: [] },
  { key: 'goodyear', display: 'Goodyear', aliases: [] },
  { key: 'yokohama', display: 'Yokohama', aliases: [] },
  { key: 'bfgoodrich', display: 'BFGoodrich', aliases: [] },
  { key: 'dunlop', display: 'Dunlop', aliases: [] },
  { key: 'marshal', display: 'Marshal', aliases: [] },
  { key: 'laufenn', display: 'Laufenn', aliases: ['Hankook Laufenn'] },
  { key: 'matador', display: 'Matador', aliases: [] },
  { key: 'roadstone', display: 'Roadstone', aliases: [] },
  { key: 'tigar', display: 'Tigar', aliases: [] },
  { key: 'toyo', display: 'Toyo', aliases: [] },
  { key: 'nexen', display: 'Nexen', aliases: [] },
  { key: 'petlas', display: 'Petlas', aliases: [] },

  { key: 'hifly', display: 'Hifly', aliases: [] },
  { key: 'roadx', display: 'RoadX', aliases: ['Sailun RoadX'] },
  { key: 'linglong leao', display: 'LingLong Leao', aliases: ['LEAO', 'LingLong'] },
  { key: 'kavir', display: 'Kavir', aliases: ['KAVIR TIRE'] },
  { key: 'contyre', display: 'Contyre', aliases: [] },
  { key: 'atlander', display: 'Atlander', aliases: [] },
  { key: 'roadmarch', display: 'Roadmarch', aliases: [] },
  { key: 'roadcruza', display: 'Roadcruza', aliases: [] },
  { key: 'bars', display: 'Bars', aliases: [] },
  { key: 'nortec', display: 'NorTec', aliases: [] },
  { key: 'powertrac', display: 'Powertrac', aliases: [] },
  { key: 'westlake', display: 'Westlake', aliases: [] },
  { key: 'goodride', display: 'Goodride', aliases: [] },
  { key: 'tracmax', display: 'Tracmax', aliases: [] },
  { key: 'blackarrow', display: 'Blackarrow', aliases: [] },
  { key: 'royal black', display: 'Royal Black', aliases: [] },
  { key: 'yazd', display: 'Yazd', aliases: [] },

  { key: 'trebl', display: 'TREBL', aliases: [] },
  { key: 'neo', display: 'NEO', aliases: [] },
  { key: 'scad', display: 'SCAD', aliases: ['скад', 'skad', 'skad original'] },
  { key: 'alcasta', display: 'Alcasta', aliases: [] },
  { key: 'asterro', display: 'Asterro', aliases: [] },
  { key: 'carwel', display: 'Carwel', aliases: [] },
  { key: 'khomen wheels', display: 'Khomen Wheels', aliases: ['khomen'] },
  { key: 'k&k', display: 'K&K', aliases: ['кик', 'k&amp;k'] },
  { key: 'ifree', display: 'iFree', aliases: [] },
  { key: 'accuride', display: 'ACCURIDE', aliases: ['Accuride Wheels'] },
  { key: 'd&p', display: 'D&P', aliases: ['d&amp;p'] },
  { key: 'kronprinz', display: 'Kronprinz', aliases: [] },
  { key: 'mefro', display: 'MEFRO (Аккурайд/KRONPRINZ)', aliases: ['mefro'] },
  { key: 'lemmerz', display: 'Lemmerz', aliases: [] },
  { key: 'yamato segun', display: 'Yamato Segun', aliases: [] },
];

const collapseSpaces = (value) => value.trim().replace(/\s+/g, ' ');

const emptyBrand = () => ({ key: null, display: null, known: false });

const aliasIndex = new Map();

for (const entry of BRAND_CANON) {
  const tokens = [entry.display, ...entry.aliases];
  for (const token of tokens) {
    const folded = collapseSpaces(String(token)).toLowerCase();
    const prev = aliasIndex.get(folded);
    if (prev && prev.key !== entry.key) {
      throw new Error(
        `Коллизия алиаса бренда «${folded}»: ${prev.display} и ${entry.display}`
      );
    }
    aliasIndex.set(folded, entry);
  }
}

/**
 * @param {unknown} rawBrand
 * @returns {{ key: string | null, display: string | null, known: boolean }}
 */
export function resolveCanonicalBrand(rawBrand) {
  if (typeof rawBrand !== 'string') {
    return emptyBrand();
  }

  const trimmed = collapseSpaces(rawBrand);
  if (!trimmed) {
    return emptyBrand();
  }

  const entry = aliasIndex.get(trimmed.toLowerCase());
  if (entry) {
    return { key: entry.key, display: entry.display, known: true };
  }

  return { key: trimmed.toLowerCase(), display: trimmed, known: false };
}

/**
 * Уникальные написания, которых нет в каноне: trim и один пробел, как display.
 * Пустые и нестроки не попадают в отчёт.
 * @param {unknown} rawBrands
 * @returns {string[]}
 */
export function collectUnknownBrands(rawBrands) {
  const seen = new Set();
  const list = Array.isArray(rawBrands) ? rawBrands : [];

  for (const raw of list) {
    const resolved = resolveCanonicalBrand(raw);
    if (!resolved.known && resolved.display) {
      seen.add(resolved.display);
    }
  }

  return [...seen].sort((a, b) => a.localeCompare(b, 'ru'));
}
