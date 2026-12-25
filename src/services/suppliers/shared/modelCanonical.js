/**
 * Канон модели шины: display в карточке и поиске.
 * Справочники по бренду и сезону — `tyreModelCatalog/<brand>/summer|winter.js`.
 *
 * В aliases только написания, которые не сводятся к display через lower-case.
 */

import { buildAliasIndex, collapseSpaces } from './tyreModelCatalog/aliasIndex';
import { IKON_SUMMER_TYRE_MODELS } from './tyreModelCatalog/ikon/summer';
import { IKON_WINTER_TYRE_MODELS } from './tyreModelCatalog/ikon/winter';
import { YOKOHAMA_SUMMER_TYRE_MODELS } from './tyreModelCatalog/yokohama/summer';
import { YOKOHAMA_WINTER_TYRE_MODELS } from './tyreModelCatalog/yokohama/winter';
import { PIRELLI_SUMMER_TYRE_MODELS } from './tyreModelCatalog/pirelli/summer';
import { PIRELLI_WINTER_TYRE_MODELS } from './tyreModelCatalog/pirelli/winter';
import { FORMULA_SUMMER_TYRE_MODELS } from './tyreModelCatalog/formula/summer';
import { FORMULA_WINTER_TYRE_MODELS } from './tyreModelCatalog/formula/winter';
import { GISLAVED_SUMMER_TYRE_MODELS } from './tyreModelCatalog/gislaved/summer';
import { GISLAVED_WINTER_TYRE_MODELS } from './tyreModelCatalog/gislaved/winter';

export { IKON_SUMMER_TYRE_MODELS } from './tyreModelCatalog/ikon/summer';
export { IKON_WINTER_TYRE_MODELS } from './tyreModelCatalog/ikon/winter';
export { YOKOHAMA_SUMMER_TYRE_MODELS } from './tyreModelCatalog/yokohama/summer';
export { YOKOHAMA_WINTER_TYRE_MODELS } from './tyreModelCatalog/yokohama/winter';
export { PIRELLI_SUMMER_TYRE_MODELS } from './tyreModelCatalog/pirelli/summer';
export { PIRELLI_WINTER_TYRE_MODELS } from './tyreModelCatalog/pirelli/winter';
export { FORMULA_SUMMER_TYRE_MODELS } from './tyreModelCatalog/formula/summer';
export { FORMULA_WINTER_TYRE_MODELS } from './tyreModelCatalog/formula/winter';
export { GISLAVED_SUMMER_TYRE_MODELS } from './tyreModelCatalog/gislaved/summer';
export { GISLAVED_WINTER_TYRE_MODELS } from './tyreModelCatalog/gislaved/winter';

const emptyModel = () => ({ key: null, display: null, known: false });

/** @type {Record<string, { summer: import('./tyreModelCatalog/catalogEntry.js').TyreModelCatalogEntry[], winter: import('./tyreModelCatalog/catalogEntry.js').TyreModelCatalogEntry[] }>} */
const BRAND_TYRE_CATALOGS = {
  Ikon: {
    summer: IKON_SUMMER_TYRE_MODELS,
    winter: IKON_WINTER_TYRE_MODELS,
  },
  Yokohama: {
    summer: YOKOHAMA_SUMMER_TYRE_MODELS,
    winter: YOKOHAMA_WINTER_TYRE_MODELS,
  },
  Pirelli: {
    summer: PIRELLI_SUMMER_TYRE_MODELS,
    winter: PIRELLI_WINTER_TYRE_MODELS,
  },
  Formula: {
    summer: FORMULA_SUMMER_TYRE_MODELS,
    winter: FORMULA_WINTER_TYRE_MODELS,
  },
  Gislaved: {
    summer: GISLAVED_SUMMER_TYRE_MODELS,
    winter: GISLAVED_WINTER_TYRE_MODELS,
  },
};

function buildSeasonIndexes(entries) {
  return {
    summer: buildAliasIndex(entries.summer),
    winter: buildAliasIndex(entries.winter),
  };
}

const brandTyreIndexes = Object.fromEntries(
  Object.entries(BRAND_TYRE_CATALOGS).map(([brand, entries]) => [
    brand,
    buildSeasonIndexes(entries),
  ])
);

function normalizeSeason(season) {
  if (season == null || season === '') return '';
  return collapseSpaces(String(season)).toLowerCase();
}

function lookupCatalogEntry(brandDisplay, trimmed, season) {
  const indexes = brandTyreIndexes[brandDisplay];
  if (!indexes) return undefined;

  const folded = trimmed.toLowerCase();
  const s = normalizeSeason(season);
  if (s === 'w') {
    return indexes.winter.get(folded);
  }
  if (s === 's') {
    return indexes.summer.get(folded);
  }
  return indexes.summer.get(folded) ?? indexes.winter.get(folded);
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
  const trimmed = collapseSpaces(rawModel);
  if (!trimmed) {
    return emptyModel();
  }

  if (!BRAND_TYRE_CATALOGS[brandDisplay]) {
    return passthrough(rawModel);
  }

  const entry = lookupCatalogEntry(brandDisplay, trimmed, season);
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