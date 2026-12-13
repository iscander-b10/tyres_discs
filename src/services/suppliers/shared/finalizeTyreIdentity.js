/**
 * Единственное место, которое фиксирует имя каталога шины.
 * Трансформер оставляет черновик title; повторный вызов по готовой строке
 * ничего не меняет. Диски сюда не передают.
 */
import { resolveCanonicalBrand } from './brandCanonical';
import { resolveCanonicalTyreModel } from './modelCanonical';
import {
  resolveCatalogLoadIndex,
  resolveCatalogSpeedIndex,
} from '../../../catalog/core/resolveCatalogIndices';

const TRAILING_YEAR_WORD = /\s+год\s*$/i;

function indexReadSource(item) {
  const title = typeof item.title === 'string' ? item.title : '';
  const stripped = title.replace(TRAILING_YEAR_WORD, '').trim();
  if (!title || stripped === title.trim()) return item;
  return { ...item, title: stripped };
}

function hasTrailingYearWord(title) {
  return TRAILING_YEAR_WORD.test(String(title || '').trim());
}

function catalogTyreTitle(brand, model, loadIndex, speedIndex, keepYear) {
  const parts = [brand, model].filter(
    (part) => typeof part === 'string' && part.trim()
  );
  const load = typeof loadIndex === 'string' ? loadIndex.trim() : '';
  const speed = typeof speedIndex === 'string' ? speedIndex.trim() : '';
  const tail = `${load}${speed}`;
  if (tail) parts.push(tail);
  if (keepYear) parts.push('год');
  return parts.join(' ');
}

/**
 * @param {object} item строка шины после трансформера или normalizeTire
 * @returns {object}
 */
export function finalizeTyreIdentity(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return item;

  const brand = resolveCanonicalBrand(item.brand).display;
  const model = resolveCanonicalTyreModel(item.model, {
    brand,
    season: item.season,
  }).display;
  const keepYear = hasTrailingYearWord(item.title);
  const indexSource = indexReadSource(item);
  const loadIndex = resolveCatalogLoadIndex(indexSource);
  const speedIndex = resolveCatalogSpeedIndex(indexSource);

  return {
    ...item,
    brand,
    model,
    loadIndex,
    speedIndex,
    title: catalogTyreTitle(brand, model, loadIndex, speedIndex, keepYear),
  };
}
