/**
 * RunFlat из текстовых полей прайса (нет отдельной колонки у ШинаСу / Семисотнов).
 * FR (фрикционная) и колонка «Описание» не используются.
 */

const RUN_FLAT_TEXT = /run\s*flat|runflat/i;

/** RF после индекса в наименовании Семисотнов (не путать с FR). */
const SEMISOTNOV_RF_TOKEN = /(?:^|\s)RF(?:\s|$|[?.])/i;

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