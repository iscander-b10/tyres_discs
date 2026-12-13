import { calculateSellingPrice, getDiscMargin, getMargin } from '../../dataTransformers';
import { resolveCanonicalBrand } from '../shared/brandCanonical';
import { joinBrandAndModel, normalizeModelText } from '../shared/deriveModel';
import { resolveCanonicalTyreModel } from '../shared/modelCanonical';

const normalizeModel = (model) => {
  const text = String(model ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ');
  return normalizeModelText(text);
};

const parseDiameter = (diameter, commercial) => {
  const base = `R${diameter}`;
  return commercial === 'Да' ? `${base}C` : base;
};

const parseSeason = (season) => season === 'Зимние' ? 'w' : 's';
const parseSpikes = (spikes) => spikes === 'Да';
const parseRunflat = (value) => String(value ?? '').trim().toUpperCase().includes('ДА');

/** Маркировка XL в индексе Вершины не входит в load/speed для каталога. */
const stripVershinaIndexMarking = (value) => {
  if (value == null || value === '') return '';
  return String(value)
    .replace(/\bXL\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
};

const speedLetterFromVershina = (speedRaw) => {
  const folded = stripVershinaIndexMarking(speedRaw);
  if (!folded) return '';
  const letter = folded.match(/[A-Za-z]/)?.[0];
  return letter ? letter.toUpperCase() : '';
};

/** Черновик индекса в title: load_speed_index или load_index + speed_index. */
const vershinaTyreLoadSpeedSuffix = (tyre) => {
  const fromCombined = stripVershinaIndexMarking(tyre?.load_speed_index);
  if (fromCombined) return fromCombined;

  const load = stripVershinaIndexMarking(tyre?.load_index);
  const speed = speedLetterFromVershina(tyre?.speed_index);
  if (!load && !speed) return '';
  return `${load}${speed}`.trim();
};

export const transformTyres = (rawData, storeId) => {
  const tyresArray = rawData.data.tyres;
  if (!tyresArray || !Array.isArray(tyresArray)) {
    throw new Error('Неверная структура данных шин от Вершины');
  }

  return tyresArray.map((tyre) => {
    const normalizedBrand = resolveCanonicalBrand(tyre.brand).display;
    const season = parseSeason(tyre.season);
    const model = resolveCanonicalTyreModel(normalizeModel(tyre.model), {
      brand: normalizedBrand,
      season,
    }).display;
    const margin = getMargin(normalizedBrand, storeId);
    const sellingPrice = calculateSellingPrice(tyre.price_opt, margin);
    const rim = parseDiameter(tyre.diameter, tyre.commercial);
    const newTitle = `${joinBrandAndModel(normalizedBrand, model)} ${vershinaTyreLoadSpeedSuffix(tyre)}`.replace(/\s+/g, ' ').trim();
    const sizeTitle = `${tyre.width}/${tyre.height}${rim}`; 
    return {
      id: `vershina_${tyre.cae}`,
      code: tyre.cae,
      brand: normalizedBrand,
      model,
      width: tyre.width,
      profile: tyre.height,
      diameter: rim,                                
      season,
      spikes: parseSpikes(tyre.thorn),
      amount: tyre.stock_krd_main + tyre.stock_stavropol,
      title: newTitle,
      sizeTitle,
      price: tyre.price_opt,
      websitePrice: tyre.price_mic,
      sellingPrice,
      photoUrl: tyre.photo,
      runflat: parseRunflat(tyre.runflat),
      supplier: 'Вершина',
    };
  });
};

const parseDiscType = (type) => {
  if (type === 'литой') return 'Литой';
  if (type === 'штампованный') return 'Штампованный';
  return ''; // или значение по умолчанию, если тип неизвестен
};

export const transformDiscs = (rawData, storeId) => {
  const discsArray = rawData.data.rims;
  if (!discsArray || !Array.isArray(discsArray)) {
    throw new Error('Неверная структура данных дисков от Вершины');
  }

  return discsArray.map((disc) => {
    const brand = resolveCanonicalBrand(disc.brand).display;
    const model = normalizeModelText(disc.model);
    const newTitle = `${brand ?? ''} ${model ?? ''}`.replace(/\s+/g, ' ').trim();
    const sizeTitle = `${parseDiameter(disc.rims_height)} / ${disc.rims_width}J PCD ${disc.rims_count_bolt}x${disc.rims_distance_bolt} ET ${disc.rims_et} ЦО ${disc.rims_hub}`;

    return {
      id: `vershina_${disc.cae}`,
      code: disc.cae,
      brand,
      model,
      diameter: parseDiameter(disc.rims_height),
      width: disc.rims_width,
      pn: disc.rims_count_bolt,
      pcd: disc.rims_distance_bolt,
      et: disc.rims_et,
      cb: disc.rims_hub,
      diskType: parseDiscType(disc.rims_type),
      color: disc.rims_color,
      amount: disc.stock_krd_main + disc.stock_stavropol,
      title: newTitle,
      sizeTitle,
      price: disc.price_opt,
      websitePrice: disc.price_mic,
      sellingPrice: calculateSellingPrice(disc.price_opt, getDiscMargin(storeId)),
      photoUrl: disc.photo,
      supplier: 'Вершина'
    };
  });
};