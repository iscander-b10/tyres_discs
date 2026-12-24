/**
 * RunFlat из текстовых полей прайса (нет отдельной колонки у ШинаСу / Семисотнов).
 * FR (фрикционная) и колонка «Описание» не используются.
 */

const RUN_FLAT_TEXT = /run\s*flat|runflat/i;

/** Run Flat / RUNFLAT, в т.ч. слеплено с ✩ (Вершина: RUN FLAT✩). */
const RUN_FLAT_IN_TEXT = /(?:run\s*flat|runflat)\s*✩?/iu;

/** RF после индекса в наименовании Семисотнов (не путать с FR, не резать RF10/RF11). */
const SEMISOTNOV_RF_TOKEN = /(?:^|\s)RF(?:\s|$|[?.])/i;

const RUN_FLAT_PHRASE_STRIP = /(?:run\s*flat|runflat)\s*✩?/giu;

/**
 * @param {string} text
 */
export function modelTextContainsRunflatMarker(text) {
  const s = String(text ?? '');
  if (RUN_FLAT_IN_TEXT.test(s)) return true;
  return SEMISOTNOV_RF_TOKEN.test(s);
}

/**
 * Поле runflat + маркер в model: снимаем Run Flat только если итоговый runflat true.
 * Маркер в model при false в колонке поднимает runflat в true.
 *
 * @param {string} modelText
 * @param {boolean | null | undefined} runflatFromField
 * @returns {{ modelText: string, runflat: boolean }}
 */
export function applyRunflatToModelText(modelText, runflatFromField = false) {
  const fromField = runflatFromField === true;
  const fromModel = modelTextContainsRunflatMarker(modelText);
  const runflat = fromField || fromModel;

  let text = String(modelText ?? '');
  if (!runflat) {
    return { modelText: text.replace(/\s+/g, ' ').trim(), runflat: false };
  }

  text = stripRunflatMarkersFromModelText(text);
  return { modelText: text.replace(/\s+/g, ' ').trim(), runflat: true };
}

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