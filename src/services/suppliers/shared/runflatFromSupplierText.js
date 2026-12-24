/**
 * RunFlat из текстовых полей прайса (нет отдельной колонки у ШинаСу / Семисотнов).
 * FR (фрикционная) и колонка «Описание» не используются.
 */

const RUN_FLAT_TEXT = /run\s*flat|runflat/i;

/** RF после индекса в наименовании Семисотнов (не путать с FR, не резать RF10/RF11). */
const SEMISOTNOV_RF_TOKEN = /(?:^|\s)RF(?:\s|$|[?.])/i;

const RUN_FLAT_PHRASE_STRIP = /\b(?:run\s*flat|runflat)\b/giu;

/**
 * Убирает runflat-маркеры из строки модели перед resolveCanonicalTyreModel.
 * @param {string} text
 * @param {{ stripOnlyIfRunflatKnown?: boolean, runflatKnown?: boolean }} [options]
 */
export function stripRunflatMarkersFromModelText(text, options = {}) {
  const stripOnlyIfRunflatKnown = options.stripOnlyIfRunflatKnown === true;
  const runflatKnown = options.runflatKnown === true;
  let result = String(text ?? '');

  if (stripOnlyIfRunflatKnown && !runflatKnown) {
    return result.replace(/\s+/g, ' ').trim();
  }

  result = result.replace(RUN_FLAT_PHRASE_STRIP, ' ');
  result = result.replace(new RegExp(SEMISOTNOV_RF_TOKEN.source, 'gi'), ' ');
  return result.replace(/\s+/g, ' ').trim();
}

export function runflatFromShinaSuTyreRow(row) {
  const model = String(row?.['Модель'] ?? '');
  const nomenclature = String(row?.['Номенклатура'] ?? '');
  return RUN_FLAT_TEXT.test(model) || RUN_FLAT_TEXT.test(nomenclature);
}

export function runflatFromSemisotnovTyreRow(tyre) {
  const model = String(tyre?.Модель ?? '');
  const name = String(tyre?.Наименование ?? '');
  if (RUN_FLAT_TEXT.test(model) || RUN_FLAT_TEXT.test(name)) return true;
  return SEMISOTNOV_RF_TOKEN.test(name) || SEMISOTNOV_RF_TOKEN.test(model);
}