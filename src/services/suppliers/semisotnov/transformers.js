import { calculateSellingPrice, getDiscMargin, getMargin } from '../../dataTransformers';
import { resolveCanonicalBrand } from '../shared/brandCanonical';
import { resolveCanonicalTyreModel } from '../shared/modelCanonical';
import {
  applyRunflatToModelText,
  runflatFromSemisotnovTyreRow,
} from '../shared/runflatFromSupplierText';
import { normalizeModelText } from '../shared/deriveModel';

/** Metric + flotation sizes: 205/55R16, 175/80-16, 31x10.5R15, 31*10.5-15. */
const parseTyreSize = (sizeStr) => {
  const raw = String(sizeStr ?? '').trim().replace(/,/g, '.');
  if (!raw) {
    return { width: 0, profile: 0, diameter: '' };
  }

  // 31x10.5R15 | 31x10.5-15 | 31*10.5-15
  let match = raw.match(
    /^(\d+(?:\.\d+)?)\s*[xXхХ*]\s*(\d+(?:\.\d+)?)\s*[rR\-–—]\s*(\d+)\s*([CcСс])?$/u
  );
  if (match) {
    const cargo = match[4] ? 'C' : '';
    return {
      width: Number(match[1]),
      profile: Number(match[2]),
      diameter: `R${match[3]}${cargo}`,
    };
  }

  // 205/55R16 | 175/80-16 | 215/90R15C | 185R14C
  match = raw.match(
    /^(\d+(?:\.\d+)?)(?:\s*[/.]\s*(\d+(?:\.\d+)?))?\s*[rR\-–—]\s*(\d+)\s*([CcСс])?$/u
  );
  if (match) {
    const cargo = match[4] ? 'C' : '';
    return {
      width: Number(match[1]),
      profile: match[2] != null ? Number(match[2]) : 0,
      diameter: `R${match[3]}${cargo}`,
    };
  }

  return { width: 0, profile: 0, diameter: '' };
};

/** Size token inside Наименование (R, hyphen, *, x). Avoid eating model codes like Я-245-1. */
const TYRE_SIZE_IN_TEXT_RE =
  /\d{2,3}\s*[\/xXхХ*]\s*\d+(?:\.\d+)?\s*[rR\-–—]\s*\d{2}[CcСс]?|\d{3}\s*[rR\-–—]\s*\d{2}[CcСс]?|\d{2}\s*[xXхХ*]\s*\d+(?:\.\d+)?\s*[rR\-–—]\s*\d{2}[CcСс]?/u;

const hasYearMarker = (str) => /(?:^|\s)год(?:\s|$)/i.test(String(str ?? ''));

const stripTyreNoise = (str) => {
  let result = String(str ?? '');

  result = result.replace(TYRE_SIZE_IN_TEXT_RE, ' ');
  result = result.replace(/(?:^|\s)нешипуемая\.?(?=\s|$)/gi, ' ');
  // «шип» внутри «шипа» раньше оставлял «без а» и прятал индекс.
  result = result.replace(/(?:^|\s)без\s+шипа?(?=\s|$)/gi, ' ');
  result = result.replace(/(?:^|\s)шип\.?(?=\s|$)/gi, ' ');
  result = result.replace(/(?:^|\s)б\s*[\/\\]\s*к\.?(?=\s|$)/gi, ' ');
  result = result.replace(/\(\s*кам\.?\s*\)/gi, ' ');
  result = result.replace(/(?:^|\s)кам\.(?=\s|$)/gi, ' ');
  // Duplicate brand in parentheses, e.g. (BFGoodrich)
  result = result.replace(/\(\s*[A-Za-zА-Яа-яЁё][A-Za-zА-Яа-яЁё\s./&\-]*\s*\)/gu, ' ');
  result = result.replace(/^[CcСс](?=\s|$)\s*/u, '');
  result = result.replace(/\s+/g, ' ').trim();
  // Year marker handled separately for title — strip from model source
  result = result.replace(/(?:^|\s)год$/i, '').trim();

  return result;
};

const stripLeadingBrand = (text, brand) => {
  let rest = String(text ?? '').trim();
  const brandStr = String(brand ?? '').trim();
  if (!rest || !brandStr) return rest;

  const escaped = brandStr.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  rest = rest.replace(new RegExp(`^${escaped}(?=\\s|$)`, 'i'), '').trim();
  // "Кама Евро" raw vs normalized "Кама"
  rest = rest.replace(/^кама(?:\s+евро)?(?=\s|$)/i, '').trim();
  return rest;
};

const cleanTyreModelCandidate = (text, brand) => {
  let rest = stripTyreNoise(text);
  rest = stripLeadingBrand(rest, brand);
  // Raw model often still starts with un-normalized brand spellings
  rest = rest
    .replace(
      /^(?:кама(?:\s+евро)?|алтай(?:шина)?|волтайр|viatti|nexen|blackarrow|bfg(?:oodrich)?|roadcruza|voltyre)(?=\s|$)\s*/iu,
      ''
    )
    .trim();
  rest = rest.replace(/(?:^|\s)кам\.$/iu, '').trim();
  return normalizeModelText(rest);
};

/**
 * Индекс в прайсе Семисотнова — отдельный токен в Наименование (91H, 118/115Q),
 * обычно после модели. Код модели (V105S, AE51H, 830P) этим токеном не является:
 * он либо не начинается с цифр, либо перед настоящим индексом стоит ещё один.
 * Хвост после индекса (RF, XL, Белая надпись, 8PR, год) не мешает.
 * Т → T, Н → H. Нет ни нагрузки, ни скорости — пусто, второе значение не выдумывается.
 */
const LOAD_SPEED_TOKEN_RE = /^(\d{2,3}(?:\/\d{2,3})?)([A-Za-zА-Яа-яЁё])$/u;

const normalizeSpeedLetter = (letter) => {
  const ch = String(letter || '');
  if (ch === 'Т' || ch === 'т') return 'T';
  if (ch === 'Н' || ch === 'н') return 'H';
  if (!/^[A-Za-z]$/.test(ch)) return '';
  return ch.toUpperCase();
};

const extractIndicesFromName = (name) => {
  const stripped = stripTyreNoise(name);
  const tokens = stripped.split(/\s+/).filter(Boolean);
  for (let i = tokens.length - 1; i >= 0; i -= 1) {
    const match = tokens[i].match(LOAD_SPEED_TOKEN_RE);
    if (!match) continue;
    const letter = normalizeSpeedLetter(match[2]);
    if (!letter) continue;
    const rest = [...tokens.slice(0, i), ...tokens.slice(i + 1)].join(' ');
    return { indices: `${match[1]}${letter}`, rest };
  }
  return { indices: '', rest: stripped };
};

const pickTyreModel = (rawModel, nameForModel, brand) => {
  const fromRaw = cleanTyreModelCandidate(rawModel, brand);
  const fromName = cleanTyreModelCandidate(nameForModel, brand);

  // Поле Модель — код из прайса. Хвост Наименование добавляет б/к, XL, страну, OE.
  if (fromRaw && !/^\d+(?:[.,]\d+)?\s*[\/x*\-]/u.test(fromRaw)) {
    return fromRaw;
  }
  return fromName || fromRaw;
};

const buildTyreTitle = (brand, model, indices, keepYear) => {
  const parts = [brand, model, indices].filter(Boolean);
  let title = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (keepYear) {
    title = `${title} год`.replace(/\s+/g, ' ').trim();
  }
  return title;
};

const parseSeason = (season) => season.includes('Да') ? 's' : 'w';

const parseSpikes = (spikes) => spikes.includes('шипованная') ? true : false;

export const transformTyres = (rawData, storeId) => {
  const tyresArray = rawData.Выгрузка_Шины.Шина;
  if (!tyresArray || !Array.isArray(tyresArray)) {
    throw new Error('Неверная структура данных шин от Семисотнова');
  }

  return tyresArray.map((tyre) => {
    const sizeData = parseTyreSize(tyre.Типоразмер);
    const { width, profile, diameter } = sizeData;
    const normalizedBrand = resolveCanonicalBrand(tyre.Бренд).display;
    const keepYear = hasYearMarker(tyre.Наименование);

    const { indices, rest: nameForModel } = extractIndicesFromName(tyre.Наименование);

    const season = parseSeason(tyre.Лето);
    const runflatFromRow = runflatFromSemisotnovTyreRow(tyre);
    const { modelText: modelForCanon, runflat } = applyRunflatToModelText(
      pickTyreModel(tyre.Модель, nameForModel, normalizedBrand),
      runflatFromRow
    );
    const model = resolveCanonicalTyreModel(modelForCanon, {
      brand: normalizedBrand,
      season,
    }).display;
    const title = buildTyreTitle(normalizedBrand, model, indices, keepYear);

    const margin = getMargin(normalizedBrand, storeId);
    const sellingPrice = calculateSellingPrice(tyre.Цена, margin);
    return {
      id: `semisotnov_${tyre.Код}`,
      code: tyre.Код,
      brand: normalizedBrand,
      model,
      width,
      profile,
      diameter,
      season,
      spikes: parseSpikes(tyre.Шипы),
      amount: tyre.Остаток,
      title,
      sizeTitle: tyre.Типоразмер,
      price: tyre.Цена,
      sellingPrice,
      photoUrl: tyre.Фото,
      runflat,
      supplier: 'Семисотнов',
    };
  });
};

const parseDiscDiameter = (diameter) => `R${diameter}`;
const STAMPED_DISC_BRANDS = new Set(['Better', 'R-STEEL', 'TREBL', 'ТЗСК', 'КрКЗ', 'Asterro', 'Mefro', 'ACCURIDE', 'Тайвань &amp; Китай', 'Нижний Новгород', 'KRONPRINZ', 'ARRIVO', 'SRW', 'Gold Wheel', 'LAND STAR', 'Jantsa', 'LEMMERZ']);
const parseDiskTypeByBrand = (brand) => (
  STAMPED_DISC_BRANDS.has(String(brand).trim()) ? 'Штампованный' : 'Литой'
);

const decodeHtmlEntities = (value) => String(value ?? '')
  .replace(/&amp;/gi, '&')
  .replace(/&lt;/gi, '<')
  .replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"')
  .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));

const escapeRegExp = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Alias spellings for a disc brand (raw + normalized). Lead/trail/paren strip only. */
const getDiscBrandAliases = (rawBrand, normalizedBrand) => {
  const raw = String(rawBrand ?? '').trim();
  const norm = String(normalizedBrand ?? '').trim();
  const decodedRaw = decodeHtmlEntities(raw);
  const decodedNorm = decodeHtmlEntities(norm);
  const aliases = [raw, decodedRaw, norm, decodedNorm];

  const key = decodedNorm.toLowerCase();
  const rawKey = decodedRaw.toLowerCase();

  if (key === 'scad' || rawKey === 'скад' || rawKey === 'scad') {
    aliases.push('SCAD', 'Скад', 'скад', 'scad');
  }
  if (key === 'k&k' || /^k\s*&\s*k$/i.test(decodedRaw)) {
    aliases.push('K&K', 'K&k', 'K & K', 'КиК', 'кик');
  }
  if (key === 'carwel' || rawKey === 'carwel') {
    aliases.push('Carwel', 'CARWEL');
  }
  if (key === 'r-steel' || /^r-?steel$/i.test(decodedRaw)) {
    aliases.push('R-STEEL', 'R-Steel', 'R-steel');
  }
  if (key === 'replay' || rawKey === 'replay') {
    aliases.push('Replay', 'replay');
  }
  if (key === 'stuttgart' || rawKey === 'stuttgart') {
    aliases.push('Stuttgart', 'stuttgart');
  }
  if (key.startsWith('mefro') || rawKey === 'mefro') {
    aliases.push('Mefro', 'MEFRO', 'mefro');
  }
  if (key === 'yamato segun' || rawKey === 'yamato segun') {
    aliases.push('Yamato Segun', 'YAMATO segun', 'YAMATO Segun');
  }
  // Multi-word LS lines still echo bare "LS" after the full brand is stripped
  if (/^ls\b/i.test(decodedNorm) && !/^ls$/i.test(decodedNorm)) {
    aliases.push('LS');
  }

  return [...new Set(
    aliases.map((a) => String(a ?? '').trim()).filter(Boolean)
  )].sort((a, b) => b.length - a.length);
};

/** Strip brand aliases only at start/end (not mid-model). */
const stripDiscBrandTokens = (text, aliases) => {
  let rest = String(text ?? '').trim();
  const tokens = [...new Set(
    (aliases || []).map((a) => String(a ?? '').trim()).filter(Boolean)
  )].sort((a, b) => b.length - a.length);

  let changed = true;
  while (changed) {
    changed = false;
    for (const token of tokens) {
      const escaped = escapeRegExp(token);
      const lead = new RegExp(`^${escaped}(?=\\s|$)`, 'i');
      if (lead.test(rest)) {
        rest = rest.replace(lead, '').replace(/\s+/g, ' ').trim();
        changed = true;
        continue;
      }
      const trail = new RegExp(`(?:^|\\s)${escaped}$`, 'i');
      if (trail.test(rest)) {
        rest = rest.replace(trail, '').replace(/\s+/g, ' ').trim();
        changed = true;
      }
    }
  }
  return rest;
};

/** Parenthetical brand echo: (скад), (replay), (replay-Т), (Segun). */
const stripDiscBrandParens = (text, aliases) => {
  let rest = String(text ?? '');
  for (const alias of aliases) {
    const escaped = escapeRegExp(alias);
    rest = rest.replace(
      new RegExp(`\\(\\s*${escaped}(?:\\s*[-–—][^)]*)?\\s*\\)`, 'gi'),
      ' '
    );
  }
  return rest;
};

const cleanDiscModel = (rawModel, rawBrand, normalizedBrand) => {
  let text = decodeHtmlEntities(rawModel);
  const aliases = getDiscBrandAliases(rawBrand, normalizedBrand);

  // Wheel size: 7.0*16, 8.5*20, 4.50*16E
  text = text.replace(/\d+\.\d+\s*[*xхXХ]\s*\d+[Ee]?/gu, ' ');
  // Integer width with typical rim diameter 13–22
  text = text.replace(/\b\d{1,2}\s*[*xхXХ]\s*(?:1[3-9]|2[0-2])\b/gu, ' ');
  // PCD slash / star with large second value
  text = text.replace(/\b\d{1,2}\s*\/\s*\d+(?:\.\d+)?\b/g, ' ');
  text = text.replace(/\b\d{1,2}\s*[*xхXХ]\s*\d{3}(?:\.\d+)?\b/gu, ' ');
  // ET / DIA / hub (Latin + Cyrillic ЕТ)
  text = text.replace(/[EeЕе][TtТт]\s*-?\d+(?:\.\d+)?/gu, ' ');
  text = text.replace(/(?:DIA|ЦО)\s*-?\d+(?:\.\d+)?/gi, ' ');
  text = text.replace(/\b[dDд]\s*\d+(?:\.\d+)?\b/gu, ' ');
  // Article noise
  text = text.replace(/\(\s*Арт\.?\s*\d+\s*\)/gi, ' ');
  text = text.replace(/\bАрт\.?\s*\d+\b/gi, ' ');
  text = text.replace(/\(\s*\d{4,}\s*\)/g, ' ');

  text = stripDiscBrandParens(text, aliases);
  text = stripDiscBrandTokens(text, aliases);
  text = text.replace(/\(\s*\)/g, ' ');
  text = text.replace(/\s+/g, ' ').trim();
  // Trailing dots from "плат."
  text = text.replace(/\s*\.\s*$/g, '').trim();

  return normalizeModelText(text);
};

export const transformDiscs = (rawData, storeId) => {
  const discsArray = rawData.Выгрузка_Диски.Диск;
  if (!discsArray || !Array.isArray(discsArray)) {
    throw new Error('Неверная структура данных дисков от Семисотнова');
  }

  return discsArray.map((disc) => {
    const rawBrand = decodeHtmlEntities(disc.Бренд);
    const brand = resolveCanonicalBrand(rawBrand).display;
    const model = cleanDiscModel(disc.Модель, disc.Бренд, brand);
    const title = `${brand ?? ''} ${model ?? ''}`.replace(/\s+/g, ' ').trim();
    const sizeTitle = `${parseDiscDiameter(disc.Диаметр)} / ${disc.Ширина}J PCD ${disc.Болт_количество}x${disc.PCD} ET ${disc.ET} ЦО ${disc.DIA}`;
    const diskType = parseDiskTypeByBrand(disc.Бренд);

    return {
      id: `semisotnov_${disc.Код}`,
      code: disc.Код,
      brand,
      model,
      diameter: parseDiscDiameter(disc.Диаметр),
      width: disc.Ширина,
      pn: disc.Болт_количество,
      pcd: disc.PCD,
      et: disc.ET,
      cb: disc.DIA,
      diskType,
      color: disc.Цвет,
      amount: disc.Остаток,
      title,
      sizeTitle,
      price: disc.Цена,
      sellingPrice: calculateSellingPrice(disc.Цена, getDiscMargin(storeId)),
      photoUrl: disc.Фото,
      supplier: 'Семисотнов',
    };
  });
};
