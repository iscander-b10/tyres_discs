/**
 * Отпечаток и группировка шин при чтении поиска.
 * Бренд, модель, индексы и title уже записаны в строку.
 * Справочники алиасов здесь не вызываются.
 */

const KEY_SEPARATOR = '\u001f';

function storedIdentityToken(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim().toLowerCase();
  return trimmed || null;
}

function numericToken(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : null;
  }
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const num = Number(trimmed.replace(',', '.'));
  return Number.isFinite(num) ? String(num) : null;
}

function textToken(value) {
  if (value == null) return null;
  const trimmed = String(value).trim();
  return trimmed || null;
}

function booleanToken(value) {
  if (value === true) return '1';
  if (value === false) return '0';
  return null;
}

function seasonToken(value) {
  if (typeof value !== 'string') return null;
  const folded = value.trim().toLowerCase();
  if (folded === 's' || folded === 'w') return folded;
  return null;
}

function diameterToken(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function explicitCommercial(item) {
  const field = item?.commercial ?? item?.isCommercial;
  if (field === true) return true;
  if (typeof field === 'string' && /^(да|true|1)$/i.test(field.trim())) return true;
  return false;
}

function commercialToken(item, diameter) {
  if (explicitCommercial(item)) return '1';
  if (/c$/i.test(diameter)) return '1';
  return '0';
}

/** «год» в конце имени — старая резина, отдельная карточка. */
function yearMarkerToken(item) {
  return /\s+год\s*$/i.test(String(item?.title ?? '')) ? '1' : '0';
}

/**
 * Стабильный ключ одной шины. Пустая обязательная часть → null
 * (строка не склеивается ни с кем).
 * @param {object} item
 * @returns {string | null}
 */
export function buildTyreProductGroupId(item) {
  if (!item || typeof item !== 'object') return null;

  const brand = storedIdentityToken(item.brand);
  const model = storedIdentityToken(item.model);
  const width = numericToken(item.width);
  const profile = numericToken(item.profile);
  const diameter = diameterToken(item.diameter);
  const loadIndex = textToken(item.loadIndex);
  const speedIndex = textToken(item.speedIndex);
  const spikes = booleanToken(item.spikes);
  const runflat = booleanToken(item.runflat);
  const season = seasonToken(item.season);

  if (
    !brand ||
    !model ||
    width == null ||
    profile == null ||
    !diameter ||
    !loadIndex ||
    !speedIndex ||
    !spikes ||
    !runflat ||
    !season
  ) {
    return null;
  }

  return [
    brand,
    model,
    width,
    profile,
    diameter,
    loadIndex,
    speedIndex,
    spikes,
    runflat,
    season,
    commercialToken(item, diameter),
    yearMarkerToken(item),
  ].join(KEY_SEPARATOR);
}

function seedTitle(item) {
  return typeof item?.title === 'string' ? item.title : '';
}

function retailPrice(item) {
  const raw = item?.sellingPrice ?? item?.price;
  if (raw == null || raw === '') return null;
  const num = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.'));
  return Number.isFinite(num) && num > 0 ? num : null;
}

function isInStock(item) {
  const amount = typeof item?.amount === 'number' ? item.amount : Number(item?.amount);
  return Number.isFinite(amount) && amount > 0;
}

function compareOffers(a, b) {
  const stockDelta = (isInStock(a) ? 0 : 1) - (isInStock(b) ? 0 : 1);
  if (stockDelta !== 0) return stockDelta;
  const priceA = retailPrice(a);
  const priceB = retailPrice(b);
  if (priceA == null && priceB == null) return 0;
  if (priceA == null) return 1;
  if (priceB == null) return -1;
  return priceA - priceB;
}

function minRetailSortPrice(offers) {
  const stocked = [];
  const any = [];
  for (const offer of offers) {
    const price = retailPrice(offer);
    if (price == null) continue;
    any.push(price);
    if (isInStock(offer)) stocked.push(price);
  }
  const pool = stocked.length > 0 ? stocked : any;
  if (pool.length === 0) return null;
  return Math.min(...pool);
}

function supplierFilterValue(supplier) {
  if (typeof supplier !== 'string' || supplier === '') return null;
  return supplier;
}

/**
 * Плоский список IDB-строк шин → карточки-группы.
 * Фильтр поставщика оставляет группу, если прошло хотя бы одно предложение,
 * и в карточке остаются только эти предложения.
 * Строки с пустым отпечатком не склеиваются.
 * @param {object[]} items
 * @param {{ supplier?: string }} [options]
 */
export function groupTyreSearchItems(items, options = {}) {
  const list = Array.isArray(items) ? items : [];
  const supplier = supplierFilterValue(options.supplier);
  const source = supplier
    ? list.filter((item) => item?.supplier === supplier)
    : list;

  const buckets = new Map();

  source.forEach((item, index) => {
    const groupId = buildTyreProductGroupId(item);
    const bucketKey = groupId == null ? `\0${index}\0${item?.id ?? ''}` : groupId;
    let bucket = buckets.get(bucketKey);
    if (!bucket) {
      bucket = { groupId, index, seed: item, offers: [] };
      buckets.set(bucketKey, bucket);
    }
    bucket.offers.push(item);
  });

  return Array.from(buckets.values()).map((bucket) => {
    const offers = bucket.offers.slice().sort(compareOffers);
    const id =
      bucket.groupId == null
        ? `solo:${bucket.index}:${String(bucket.seed?.id ?? '')}`
        : `group:${bucket.groupId}`;
    return {
      id,
      groupId: bucket.groupId,
      offers,
      title: seedTitle(bucket.seed),
      sortPrice: minRetailSortPrice(offers),
    };
  });
}
