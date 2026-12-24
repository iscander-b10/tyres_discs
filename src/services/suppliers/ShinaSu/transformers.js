import { calculateSellingPrice, getDiscMargin, getMargin } from '../../dataTransformers';
import { resolveCanonicalBrand } from '../shared/brandCanonical';
import { normalizeModelText } from '../shared/deriveModel';
import { resolveCanonicalTyreModel } from '../shared/modelCanonical';
import {
  applyRunflatToModelText,
  runflatFromShinaSuTyreRow,
} from '../shared/runflatFromSupplierText';

const TYRE_REQUIRED_FIELDS = [
  'Сезонность',
  'Цена',
  'Индекс нагрузки',
  'Индекс скорости',
];
const DISC_REQUIRED_FIELDS = ['Цена'];

/** Нет ключа, null, undefined или пустая строка после trim. */
const isBlankRequiredValue = (value) => {
  if (value === null || value === undefined) return true;
  return typeof value === 'string' && value.trim() === '';
};

const firstMissingRequiredField = (row, fields) => {
  for (const field of fields) {
    if (isBlankRequiredValue(row[field])) return field;
  }
  return null;
};

/** Один warn на прогон категории: счётчик и имя поля, без строк и URL. */
const warnSkippedRows = (category, counts, fields) => {
  const reported = fields.filter((field) => counts[field]);
  if (reported.length === 0) return;
  const total = reported.reduce((sum, field) => sum + counts[field], 0);
  const detail = reported.map((field) => `${field} (${counts[field]})`).join(', ');
  console.warn(`ШинаСу: пропущено строк (${category}): ${total}; поля: ${detail}`);
};

const parsePrice = (priceStr) => {
  return parseInt(priceStr.split('.')[0], 10);
};

const parseSeason = (seasonStr) => seasonStr.includes('зим') ? 'w' : 's';

const parseSpikes = (value) => {
  // if (value == null) return false;
  const str = String(value).trim().toUpperCase();
  return str.includes('ДА');
};

const isCommercialTyre = (row) => {
  const group = String(row['Номенклатура']).trim().toUpperCase();
  return group.includes('(C)');
};

const parseDiameter = (diametr, isCommercial = false) => {
  const normalized = String(diametr).replace(',', '.');
  return isCommercial ? `R${normalized}C` : `R${normalized}`;
}

const parseIndexLoad = (il) => il.split('/')[0];

const parseIndexSpeed = (is) => is.split('/')[0];

const buildShinaSuTyre = (tyre, storeId) => {
  const code = String(tyre['Код']).trim();
  const normalizedBrand = resolveCanonicalBrand(tyre['Бренд']).display;
  const season = parseSeason(tyre['Сезонность']);
  const runflatFromRow = runflatFromShinaSuTyreRow(tyre);
  let modelText = normalizeModelText(tyre['Модель']);
  const runflatResolved = applyRunflatToModelText(modelText, runflatFromRow);
  modelText = runflatResolved.modelText;
  const runflat = runflatResolved.runflat;
  const model = resolveCanonicalTyreModel(modelText, {
    brand: normalizedBrand,
    season,
  }).display;
  const loadIndex = parseIndexLoad(tyre['Индекс нагрузки']).trim();
  const speedIndex = parseIndexSpeed(tyre['Индекс скорости']).trim();
  const profile = tyre['Высота'];
  const width = tyre['Ширина'];
  const isCommercial = isCommercialTyre(tyre);
  const diameter = parseDiameter(tyre['Диаметр'], isCommercial);
  const spikes = parseSpikes(tyre['Наличие шипов']);
  const photoUrl = String(tyre['Фото']).trim();
  const price = parsePrice(tyre['Цена']);
  const amount = String(tyre['Количество']);

  const title = `${normalizedBrand ?? ''} ${model ?? ''} ${loadIndex}${speedIndex}`.replace(/\s+/g, ' ').trim();

  let sizeTitle = '';
  if (width && profile && diameter) {
    sizeTitle = `${width}/${profile}${diameter}`;
  }

  const margin = getMargin(normalizedBrand, storeId);
  const sellingPrice = calculateSellingPrice(price, margin);

  return {
    id: `shinasu_${code}`,
    code,
    width,
    profile,
    diameter,
    season,
    brand: normalizedBrand,
    model,
    title,
    sizeTitle,
    price,
    sellingPrice,
    amount,
    photoUrl,
    spikes,
    runflat,
    supplier: 'ШинаСу',
  };
};

/**
 * Преобразует данные шин
 */
export const transformTyres = (rawData, storeId) => {
  if (!Array.isArray(rawData)) {
    throw new Error('Неверная структура данных от ШинаСу');
  }

  // Фильтруем только легковые шины и убираем пустые строки
  const tyresData = rawData.filter(row => {
    const group = String(row['Номенклатурная группа'] || '').trim();
    const code = String(row['Код'] || '').trim();
    return group === 'Легковые шины' && code;
  });

  const skipped = {};
  const items = [];
  for (const tyre of tyresData) {
    const missing = firstMissingRequiredField(tyre, TYRE_REQUIRED_FIELDS);
    if (missing) {
      skipped[missing] = (skipped[missing] || 0) + 1;
      continue;
    }
    items.push(buildShinaSuTyre(tyre, storeId));
  }
  warnSkippedRows('шины', skipped, TYRE_REQUIRED_FIELDS);
  return items;
};

const parseNumber = (value) => {
  const normalized = String(value).trim().replace(',', '.');
  const num = parseFloat(normalized);
  return num;
};

const parseDIA = (dia) => parseNumber(dia);

const parsePCD = (pcd) => parseNumber(pcd);

/** When raw «Тип диска» is empty — stamped brands → Штампованный, else Литой. */
const STAMPED_DISC_BRANDS = new Set([
  'ACCURIDE',
  'ТЗСК',
  'TREBL',
  'R-STEEL',
  'Asterro',
  'MEFRO',
  'KRONPRINZ',
  'LEMMERZ',
]);

const parseDiskType = (rawType, brand) => {
  const type = String(rawType ?? '').trim();
  if (type === 'Литой' || type === 'Штампованный') {
    return type;
  }
  if (type.toLowerCase() === 'стальной') {
    return 'Штампованный';
  }
  return STAMPED_DISC_BRANDS.has(String(brand ?? '').trim())
    ? 'Штампованный'
    : 'Литой';
};

const buildShinaSuDisc = (disc, storeId) => {
  const code = disc['Код'];
  const brand = resolveCanonicalBrand(disc['Бренд']).display;
  const model = normalizeModelText(disc['Модель']);
  const width = disc['Ширина'];
  const diameter = parseDiameter(disc['Диаметр']);
  const diskType = parseDiskType(disc['Тип диска'], brand);
  const dia = parseDIA(disc['DIA']);
  const et = disc['Вылет'];
  const color = disc['Цвет'];
  const pn = disc['Количество болтов'];
  const pcd = parsePCD(disc['Диаметр отверстий']);
  const photoUrl = disc['Фото'];
  const price = parsePrice(disc['Цена']);
  const amount = disc['Количество'];

  const title = `${brand ?? ''} ${model ?? ''}`.replace(/\s+/g, ' ').trim();
  const sizeTitle = `${diameter} / ${width}J PCD ${pn}x${pcd} ET ${et} ЦО ${dia}`;

  return {
    id: `shinasu_${code}`,
    code,
    brand,
    model,
    diameter,
    width,
    pn,
    pcd,
    et,
    cb: dia,
    diskType,
    color,
    amount,
    title,
    sizeTitle,
    price,
    sellingPrice: calculateSellingPrice(price, getDiscMargin(storeId)),
    photoUrl,
    supplier: 'ШинаСу',
  };
};

/**
 * Преобразует данные дисков
 */
export const transformDiscs = (rawData, storeId) => {
  if (!Array.isArray(rawData)) {
    throw new Error('Неверная структура данных от ШинаСу');
  }

  // Фильтруем только диски и убираем пустые строки
  const discsData = rawData.filter(row => {
    const group = String(row['Номенклатурная группа'] || '').trim();
    const code = String(row['Код'] || '').trim();
    return group === 'Диски' && code; // Проверяем, что есть код
  });

  const skipped = {};
  const items = [];
  for (const disc of discsData) {
    const missing = firstMissingRequiredField(disc, DISC_REQUIRED_FIELDS);
    if (missing) {
      skipped[missing] = (skipped[missing] || 0) + 1;
      continue;
    }
    items.push(buildShinaSuDisc(disc, storeId));
  }
  warnSkippedRows('диски', skipped, DISC_REQUIRED_FIELDS);
  return items;
};
