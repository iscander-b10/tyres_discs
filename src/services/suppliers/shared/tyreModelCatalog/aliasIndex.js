export const collapseSpaces = (value) => value.trim().replace(/\s+/g, ' ');

/**
 * @param {import('./catalogEntry.js').TyreModelCatalogEntry[]} entries
 */
export function buildAliasIndex(entries) {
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