/**
 * Индексы нагрузки и скорости для подписи и отпечатка шины.
 * Один разбор: карточка, модалка и группировка поиска импортируют эти функции.
 */

const hasText = (value) => value != null && String(value).trim() !== '';

const pickText = (...values) => {
  for (const value of values) {
    if (hasText(value)) return String(value).trim();
  }
  return null;
};

/** Trailing load+speed like 92H or 91/89V (common in tyre titles). */
const TITLE_INDEX_RE = /(\d{2,3}(?:\/\d{2,3})?)([A-Za-z])\s*$/;

const deriveIndicesFromTitle = (title) => {
  const match = String(title || '').match(TITLE_INDEX_RE);
  if (!match) return { loadIndex: null, speedIndex: null };
  return {
    loadIndex: match[1],
    speedIndex: match[2].toUpperCase(),
  };
};

export const resolveCatalogLoadIndex = (item) => {
  if (!item) return null;
  const explicit = pickText(item.loadIndex, item.load_index, item.indexLoad);
  if (explicit) return explicit;

  const combined = pickText(item.load_speed_index, item.loadSpeedIndex);
  if (combined) {
    const match = combined.match(TITLE_INDEX_RE);
    if (match) return match[1];
    const digits = combined.match(/\d{2,3}(?:\/\d{2,3})?/);
    if (digits) return digits[0];
  }

  return deriveIndicesFromTitle(item.title).loadIndex;
};

export const resolveCatalogSpeedIndex = (item) => {
  if (!item) return null;
  const explicit = pickText(item.speedIndex, item.speed_index, item.indexSpeed);
  if (explicit) return explicit;

  const combined = pickText(item.load_speed_index, item.loadSpeedIndex);
  if (combined) {
    const match = combined.match(TITLE_INDEX_RE);
    if (match) return match[2].toUpperCase();
    const letter = combined.match(/[A-Za-z]\s*$/);
    if (letter) return letter[0].trim().toUpperCase();
  }

  return deriveIndicesFromTitle(item.title).speedIndex;
};
