import { calculateSellingPrice, getDiscMargin, getMargin } from '../../dataTransformers';
import { resolveCanonicalBrand } from '../shared/brandCanonical';
import { normalizeModelText } from '../shared/deriveModel';
import { resolveCanonicalTyreModel } from '../shared/modelCanonical';
import { applyRunflatToModelText } from '../shared/runflatFromSupplierText';

export const transformTyres = (rawData, storeId) => {
  if (!rawData.tyre || !Array.isArray(rawData.tyre)) {
    throw new Error('Неверная структура данных от Шинсервис');
  }

  return rawData.tyre.map((tyre) => {
    let diameter = tyre.diameter;
    diameter = diameter.replace(/^r/i, 'R');
    if (diameter.endsWith('c')) {
      diameter = diameter.slice(0, -1) + 'C';
    }

    const brand = resolveCanonicalBrand(tyre.brand).display;
    let modelText = normalizeModelText(tyre.model);
    const { modelText: modelAfterRunflat, runflat } = applyRunflatToModelText(
      modelText,
      tyre.runflat === true
    );
    modelText = modelAfterRunflat;
    const model = resolveCanonicalTyreModel(modelText, {
      brand,
      season: tyre.season,
    }).display;
    const newTitle = `${brand ?? ''} ${model ?? ''} ${tyre.loadIndex}${tyre.speedIndex}`.replace(/\s+/g, ' ').trim();
    const sizeTitle = `${tyre.width}/${tyre.profile}${diameter}`;

    const margin = getMargin(brand, storeId);
    const sellingPrice = calculateSellingPrice(tyre.price, margin);

    return {
      id: `shinservice_${tyre.sku}`,
      code: tyre.sku,
      brand,
      model,
      width: tyre.width,
      profile: tyre.profile,
      diameter,
      season: tyre.season,
      spikes: tyre.pins,
      amount: tyre.amountDetailed[0]?.total ?? tyre.amountTotal,
      title: newTitle,
      sizeTitle,
      price: tyre.price,
      websitePrice: tyre.priceRetail,
      sellingPrice,
      photoUrl: tyre.photoUrl,
      runflat,
      supplier: 'Шинсервис',
    };
  });
};

const parseDiscDiameter = (diameterString) => {
  const match = diameterString.match(/^(\d+)\s*\/\s*(\d+(?:\.\d+)?)J$/i);
  if (!match) return {};

  return {
    diameter: `R${match[1]}`,
    width: Number(match[2]),
  };
};

const parseDiscType = (typeString) => {
  const match = typeString?.match(/^(.+?)\s*\/\s*(.+)$/);
  if (!match) return {};

  let diskType = match[1].trim();
  const color = match[2].trim();

  // Замена "Стальной" → "Штампованный" (без учёта регистра)
  if (diskType.toLowerCase() === 'стальной') {
    diskType = 'Штампованный';
  }

  return {
    diskType,
    color,
  };
};

export const transformDiscs = (rawData, storeId) => {
  if (!rawData.disk || !Array.isArray(rawData.disk)) {
    throw new Error('Неверная структура данных от Шинсервис');
  }

  return rawData.disk.map((disc) => {
    const { diameter: discDiameter, width: discWidth } = parseDiscDiameter(disc.diameter);
    const { diskType, color } = parseDiscType(disc.type);
    const brand = resolveCanonicalBrand(disc.brand).display;
    const model = normalizeModelText(disc.model);
    const newTitle = `${brand ?? ''} ${model ?? ''}`.replace(/\s+/g, ' ').trim();
    const sizeTitle = `${discDiameter} / ${discWidth}J PCD ${disc.pn}x${disc.pcd} ET ${disc.et} ЦО ${disc.cb}`;

    return {
      id: `shinservice_${disc.sku}`,
      code: disc.sku,
      brand,
      model,
      diameter: discDiameter,
      width: discWidth,
      pn: disc.pn,
      pcd: disc.pcd,
      et: disc.et,
      cb: disc.cb,
      diskType,
      color,
      amount: disc.amountDetailed[0]?.total ?? disc.amountTotal,
      title: newTitle,
      sizeTitle,
      price: disc.price,
      websitePrice: disc.priceRetail,
      sellingPrice: calculateSellingPrice(disc.price, getDiscMargin(storeId)),
      photoUrl: disc.photoUrl,
      supplier: 'Шинсервис',
    };
  });
};