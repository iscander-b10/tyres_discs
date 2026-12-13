/**
 * Канон модели шины: display в карточке и поиске.
 * Бренд Ikon: отдельные справочники лета и зимы (`season` s | w).
 * Модуль без импортов.
 *
 * В aliases только написания, которые не сводятся к display через lower-case
 * (Suv/SUV, Lt/LT, Rs2/RS2 покрывает сам display).
 */

const collapseSpaces = (value) => value.trim().replace(/\s+/g, ' ');

const emptyModel = () => ({ key: null, display: null, known: false });

/** @type {{ key: string, display: string, aliases: string[] }[]} */
export const IKON_SUMMER_TYRE_MODELS = [
  { key: 'autograph aqua 3', display: 'Autograph Aqua 3', aliases: [] },
  { key: 'autograph aqua 3 suv', display: 'Autograph Aqua 3 SUV', aliases: [] },
  {
    key: 'autograph eco 3',
    display: 'Autograph Eco 3',
    aliases: ['Tyres Autograph Eco 3'],
  },
  { key: 'autograph eco c3', display: 'Autograph Eco C3', aliases: [] },
  {
    key: 'autograph eco c3 (2023-2024)',
    display: 'Autograph Eco C3 (2023-2024)',
    aliases: [],
  },
  { key: 'autograph eco c4', display: 'Autograph Eco C4', aliases: [] },
  {
    key: 'autograph ultra 2',
    display: 'Autograph Ultra 2',
    aliases: ['Tyres Autograph Ultra 2'],
  },
  {
    key: 'autograph ultra 2 suv',
    display: 'Autograph Ultra 2 SUV',
    aliases: ['Tyres Autograph Ultra 2 SUV'],
  },
  { key: 'autograph ultra 5', display: 'Autograph Ultra 5', aliases: [] },
  { key: 'autograph ultra 5 suv', display: 'Autograph Ultra 5 SUV', aliases: [] },
  {
    key: 'character aqua suv',
    display: 'Character Aqua SUV',
    aliases: [
      'Character Aqua SUV (Nordman S2 SUV)',
      'Tyres Character Aqua SUV',
    ],
  },
  {
    key: 'character eco',
    display: 'Character Eco',
    aliases: ['Character Eco (Nordman SX3)', 'Tyres Character Eco'],
  },
  {
    key: 'character eco c2',
    display: 'Character Eco C2',
    aliases: ['Tyres Character Eco C2'],
  },
  {
    key: 'character ultra',
    display: 'Character Ultra',
    aliases: ['Character Ultra (Nordman SZ2)', 'Tyres Character Ultra'],
  },
  { key: 'character ultra 2', display: 'Character Ultra 2', aliases: [] },
  { key: 'character ultra 2 suv', display: 'Character Ultra 2 SUV', aliases: [] },
  {
    key: 'magnetar a/t',
    display: 'Magnetar A/T',
    aliases: ['Magnetar AT', 'Magnetar A/t Lt'],
  },
  {
    key: 'nordman s2 suv',
    display: 'Nordman S2 SUV',
    aliases: [
      'Nordman S2 SUV (Character Aqua SUV)',
      'Tyres Nordman S2 SUV',
      'Nordman S2 Suv 2024г',
    ],
  },
  { key: 'nordman sc', display: 'Nordman SC', aliases: [] },
  {
    key: 'nordman sx3',
    display: 'Nordman SX3',
    aliases: [
      'Nordman SX3 (Character Eco)',
      'Tyres Nordman SX3',
      'Nordman Sx3 23-24г',
    ],
  },
  {
    key: 'nordman sz2',
    display: 'Nordman SZ2',
    aliases: [
      'Nordman SZ2 (Character Ultra)',
      'Tyres Nordman SZ2',
      'Nordman Sz2 23-24г',
    ],
  },
];

/** @type {{ key: string, display: string, aliases: string[] }[]} */
export const IKON_WINTER_TYRE_MODELS = [
  { key: 'autograph ice 10', display: 'Autograph Ice 10', aliases: [] },
  { key: 'autograph ice 10 suv', display: 'Autograph Ice 10 SUV', aliases: [] },
  { key: 'autograph ice 9', display: 'Autograph Ice 9', aliases: [] },
  { key: 'autograph ice 9 suv', display: 'Autograph Ice 9 SUV', aliases: [] },
  { key: 'autograph ice c3', display: 'Autograph Ice C3', aliases: [] },
  { key: 'autograph ice c4', display: 'Autograph Ice C4', aliases: [] },
  { key: 'autograph ice lt3', display: 'Autograph Ice LT3', aliases: [] },
  { key: 'autograph ice lt4', display: 'Autograph Ice LT4', aliases: [] },
  { key: 'autograph snow 3', display: 'Autograph Snow 3', aliases: [] },
  { key: 'autograph snow 3 suv', display: 'Autograph Snow 3 SUV', aliases: [] },
  { key: 'autograph snow 5', display: 'Autograph Snow 5', aliases: [] },
  { key: 'autograph snow 5 suv', display: 'Autograph Snow 5 SUV', aliases: [] },
  { key: 'autograph snow c3', display: 'Autograph Snow C3', aliases: [] },
  { key: 'autograph snow c4', display: 'Autograph Snow C4', aliases: [] },
  {
    key: 'character ice 5',
    display: 'Character Ice 5',
    aliases: ['Character Ice 5 (Nordman 5)'],
  },
  {
    key: 'character ice 7',
    display: 'Character Ice 7',
    aliases: ['Character Ice 7 (Nordman 7)'],
  },
  {
    key: 'character ice 7 suv',
    display: 'Character Ice 7 SUV',
    aliases: ['Character Ice 7 SUV (Nordman 7 SUV)'],
  },
  {
    key: 'character ice 8',
    display: 'Character Ice 8',
    aliases: ['Character Ice 8 (Nordman 8)'],
  },
  {
    key: 'character ice 8 suv',
    display: 'Character Ice 8 SUV',
    aliases: ['Character Ice 8 SUV (Nordman 8 SUV)'],
  },
  { key: 'character ice c2', display: 'Character Ice C2', aliases: [] },
  {
    key: 'character snow 2',
    display: 'Character Snow 2',
    aliases: ['Character Snow 2 (Nordman RS2)'],
  },
  {
    key: 'character snow 2 suv',
    display: 'Character Snow 2 SUV',
    aliases: ['Character Snow 2 SUV (Nordman RS2 SUV)'],
  },
  { key: 'nordman 5', display: 'Nordman 5', aliases: [] },
  {
    key: 'nordman 7',
    display: 'Nordman 7',
    aliases: ['Nordman 7 (Character Ice 7)'],
  },
  {
    key: 'nordman 7 suv',
    display: 'Nordman 7 SUV',
    aliases: ['Nordman 7 SUV (Character Ice 7 SUV)'],
  },
  {
    key: 'nordman 8',
    display: 'Nordman 8',
    aliases: ['Nordman 8 (Character Ice 8)'],
  },
  {
    key: 'nordman 8 suv',
    display: 'Nordman 8 SUV',
    aliases: ['Nordman 8 SUV (Character Ice 8 SUV)'],
  },
  {
    key: 'nordman rs2',
    display: 'Nordman RS2',
    aliases: ['Nordman RS2 (Character Snow 2)'],
  },
  {
    key: 'nordman rs2 suv',
    display: 'Nordman RS2 SUV',
    aliases: ['Nordman RS2 SUV (Character Snow 2 SUV)'],
  },
];

function buildAliasIndex(entries) {
  const index = new Map();
  for (const entry of entries) {
    const tokens = [entry.display, ...entry.aliases];
    for (const token of tokens) {
      const folded = collapseSpaces(String(token)).toLowerCase();
      const prev = index.get(folded);
      if (prev && prev.key !== entry.key) {
        throw new Error(
          `Коллизия алиаса модели «${folded}»: ${prev.display} и ${entry.display}`
        );
      }
      index.set(folded, entry);
    }
  }
  return index;
}

const ikonSummerTyreIndex = buildAliasIndex(IKON_SUMMER_TYRE_MODELS);
const ikonWinterTyreIndex = buildAliasIndex(IKON_WINTER_TYRE_MODELS);

function normalizeSeason(season) {
  if (season == null || season === '') return '';
  return collapseSpaces(String(season)).toLowerCase();
}

function lookupIkonEntry(trimmed, season) {
  const folded = trimmed.toLowerCase();
  const s = normalizeSeason(season);
  if (s === 'w') {
    return ikonWinterTyreIndex.get(folded);
  }
  if (s === 's') {
    return ikonSummerTyreIndex.get(folded);
  }
  return (
    ikonSummerTyreIndex.get(folded) ?? ikonWinterTyreIndex.get(folded)
  );
}

function passthrough(rawModel) {
  if (rawModel == null || rawModel === '') {
    return emptyModel();
  }
  const trimmed = collapseSpaces(String(rawModel));
  if (!trimmed) {
    return emptyModel();
  }
  return { key: trimmed.toLowerCase(), display: trimmed, known: false };
}

/**
 * @param {unknown} rawModel уже извлечённая модель transformer (до канона)
 * @param {{ brand?: string | null, season?: string | null }} context
 * @returns {{ key: string | null, display: string | null, known: boolean }}
 */
export function resolveCanonicalTyreModel(rawModel, { brand, season } = {}) {
  if (rawModel == null || rawModel === '') {
    return emptyModel();
  }
  if (typeof rawModel !== 'string') {
    return emptyModel();
  }

  const brandDisplay = brand != null ? collapseSpaces(String(brand)) : '';

  if (brandDisplay !== 'Ikon') {
    return passthrough(rawModel);
  }

  const trimmed = collapseSpaces(rawModel);
  if (!trimmed) {
    return emptyModel();
  }

  const entry = lookupIkonEntry(trimmed, season);
  if (entry) {
    return { key: entry.key, display: entry.display, known: true };
  }

  return { key: trimmed.toLowerCase(), display: trimmed, known: false };
}

/**
 * @param {unknown} rawModels
 * @param {{ brand?: string, season?: string }} context
 * @returns {string[]}
 */
export function collectUnknownTyreModels(rawModels, context) {
  const seen = new Set();
  const list = Array.isArray(rawModels) ? rawModels : [];

  for (const raw of list) {
    const resolved = resolveCanonicalTyreModel(raw, context);
    if (!resolved.known && resolved.display) {
      seen.add(resolved.display);
    }
  }

  return [...seen].sort((a, b) => a.localeCompare(b, 'en'));
}