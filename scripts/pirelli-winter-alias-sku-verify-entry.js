/**
 * Сверка групп алиасов зимнего Pirelli по коду бренда (CAE / brandSku / Артикулы).
 * Однократный аудит для канонизации — не production.
 */

import { fetchSupplierRaw, loadAllSuppliersData } from '../yandex/catalog-sync/src/suppliers/loadAll.js';

/** @type {{ display: string, aliases: string[] }[]} */
const USER_GROUPS = [
  { display: 'Ice Zero', aliases: ['WIceZE', 'Winter Ice Zero', 'ICE ZERO'] },
  {
    display: 'Ice Zero FR',
    aliases: ['WIceFR', 'Winter Ice Zero FR', 'ICE ZERO FRICTION'],
  },
  {
    display: 'Ice Zero FR 3',
    aliases: ['WIceFR 3', 'Winter Ice Zero FR 3', 'ICE ZERO FRICTION 3'],
  },
  { display: 'Ice Zero 2', aliases: ['WIceZE2', 'ICE ZERO 2'] },
  { display: 'P Zero Winter', aliases: [] },
  { display: 'P Zero Winter 2', aliases: ['PZERO WINTER 2'] },
  {
    display: 'Scorpion Ice Zero 2',
    aliases: ['WSIceZE2', 'SCORPION ICE ZERO 2'],
  },
  {
    display: 'Scorpion Winter',
    aliases: ['Scorpion Winter_', 'S-WNT', 'SCORPION WINTER'],
  },
  {
    display: 'Scorpion Winter 2',
    aliases: ['S-WNT 2', 'SCORPION WINTER 2'],
  },
  { display: 'Scorpion Winter 2 Noise cancelling system', aliases: [] },
  { display: 'Scorpion Winter 3 Noise cancelling system', aliases: [] },
  {
    display: 'Winter Sottozero III',
    aliases: ['WSZer3', 'Winter SottoZero Serie III', 'WINTER SOTTOZERO III'],
  },
  { display: 'Winter Sottozero II', aliases: ['WINTER SOTTOZERO II'] },
  { display: 'Winter Cinturato', aliases: ['CINTURATO WINTER'] },
  { display: 'Winter Cinturato 2', aliases: [] },
];

function norm(value) {
  if (value == null || value === '') return '';
  return String(value).trim();
}

function fold(value) {
  return norm(value).replace(/\s+/g, ' ').toLowerCase();
}

function splitShinasuBrandCae(artikuly) {
  const raw = norm(artikuly);
  if (!raw) return [];
  return raw
    .split(';')
    .map((part) => norm(part))
    .filter(Boolean);
}

function extractBrandCaes(supplierKey, row) {
  if (!row || typeof row !== 'object') return [];
  if (supplierKey === 'shinasu') return splitShinasuBrandCae(row['Артикулы']);
  if (supplierKey === 'shinservice') {
    const sku = norm(row.brandSku);
    return sku ? [sku] : [];
  }
  if (supplierKey === 'vershina' || supplierKey === 'fourtochki') {
    const cae = norm(row.cae);
    return cae ? [cae] : [];
  }
  if (supplierKey === 'semisotnov') {
    return [row['Артикул'], row['Артикул производителя'], row.cae, row.CAE]
      .map(norm)
      .filter(Boolean);
  }
  return [];
}

function modelFromRaw(supplierKey, row) {
  if (supplierKey === 'shinasu') return norm(row['Модель']);
  if (supplierKey === 'shinservice') return norm(row.model);
  if (supplierKey === 'vershina' || supplierKey === 'fourtochki') return norm(row.model);
  if (supplierKey === 'semisotnov') return norm(row.Модель) || norm(row.Наименование);
  return '';
}

function internalCode(supplierKey, row) {
  if (supplierKey === 'shinservice') return norm(row.sku);
  if (supplierKey === 'shinasu') return norm(row['Код']);
  if (supplierKey === 'vershina' || supplierKey === 'fourtochki') return norm(row.cae);
  return norm(row.Код);
}

function isWinterPirelliRaw(supplierKey, row) {
  if (supplierKey === 'shinasu') {
    const g = norm(row['Номенклатурная группа']);
    if (g !== 'Легковые шины') return false;
    return norm(row['Сезонность']).toLowerCase().includes('зим');
  }
  if (supplierKey === 'shinservice') {
    return norm(row.brand) === 'Pirelli' && row.season === 'w';
  }
  if (supplierKey === 'fourtochki') {
    return norm(row.brand) === 'Pirelli' && row.season === 'Зимняя';
  }
  if (supplierKey === 'vershina') {
    return norm(row.brand) === 'Pirelli' && row.season === 'Зимние';
  }
  if (supplierKey === 'semisotnov') {
    const brand = norm(row.Бренд || row.brand);
    const summer = String(row.Лето ?? '').includes('Да');
    return brand === 'Pirelli' && !summer;
  }
  return false;
}

function buildAliasToGroup() {
  const map = new Map();
  for (const group of USER_GROUPS) {
    const tokens = [group.display, ...group.aliases];
    for (const token of tokens) {
      const key = fold(token);
      if (map.has(key) && map.get(key) !== group.display) {
        throw new Error(`Коллизия в USER_GROUPS: «${token}»`);
      }
      map.set(key, group.display);
    }
  }
  return map;
}

function groupForLabel(label, aliasToGroup) {
  if (!label) return null;
  const exact = aliasToGroup.get(fold(label));
  if (exact) return exact;
  const base = fold(label).replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s*✩[^]*/g, '').trim();
  return aliasToGroup.get(base) ?? null;
}

async function main() {
  const aliasToGroup = buildAliasToGroup();
  const transformRows = await loadAllSuppliersData('ElistaIvanor');

  /** brandCae -> { suppliers: Map<supplier, { rawModels, transformModels, lines }> } */
  const byBrandCae = new Map();

  const transformIndex = new Map();
  for (const row of transformRows) {
    if (row.status !== 'fulfilled') continue;
    for (const tyre of row.value.tyres) {
      if (tyre.brand !== 'Pirelli' || tyre.season !== 'w') continue;
      transformIndex.set(`${row.key}:${norm(tyre.code)}`, {
        supplierKey: row.key,
        transformModel: norm(tyre.model),
        sizeTitle: norm(tyre.sizeTitle),
      });
    }
  }

  for (const supplierKey of [
    'shinservice',
    'semisotnov',
    'fourtochki',
    'shinasu',
    'vershina',
  ]) {
    let rawTyres;
    try {
      ({ rawTyres } = await fetchSupplierRaw(supplierKey));
    } catch (error) {
      console.log(JSON.stringify({ supplierKey, fetchError: String(error.message || error) }));
      continue;
    }

    const rows =
      supplierKey === 'shinservice'
        ? rawTyres?.tyre ?? []
        : supplierKey === 'vershina'
          ? rawTyres?.data?.tyres ?? []
          : supplierKey === 'fourtochki'
            ? Array.isArray(rawTyres)
              ? rawTyres
              : (rawTyres?.tires ?? rawTyres?.tyres ?? [])
            : Array.isArray(rawTyres)
              ? rawTyres
              : [];

    rows.forEach((row) => {
      if (!isWinterPirelliRaw(supplierKey, row)) return;
      const brandCaes = extractBrandCaes(supplierKey, row);
      if (brandCaes.length === 0) return;

      const rawModel = modelFromRaw(supplierKey, row);
      const code = internalCode(supplierKey, row);
      const packed = transformIndex.get(`${supplierKey}:${code}`);
      const transformModel = packed?.transformModel ?? '';

      for (const brandCae of brandCaes) {
        if (!byBrandCae.has(brandCae)) {
          byBrandCae.set(brandCae, { suppliers: new Map() });
        }
        const bucket = byBrandCae.get(brandCae);
        if (!bucket.suppliers.has(supplierKey)) {
          bucket.suppliers.set(supplierKey, {
            rawModels: new Set(),
            transformModels: new Set(),
            samples: [],
          });
        }
        const slot = bucket.suppliers.get(supplierKey);
        if (rawModel) slot.rawModels.add(rawModel);
        if (transformModel) slot.transformModels.add(transformModel);
        if (slot.samples.length < 3) {
          slot.samples.push({
            code,
            rawModel,
            transformModel,
            sizeTitle: packed?.sizeTitle,
          });
        }
      }
    });
  }

  const caeConflicts = [];
  const unmappedHits = [];
  const groupCrossChecks = [];
  const userDisplaySet = new Set(USER_GROUPS.map((g) => g.display));

  for (const [brandCae, bucket] of byBrandCae) {
    const groupsSeen = new Set();
    const labels = [];

    for (const [supplierKey, slot] of bucket.suppliers) {
      for (const raw of slot.rawModels) {
        labels.push({ supplierKey, kind: 'raw', label: raw });
        const g = groupForLabel(raw, aliasToGroup);
        if (g) groupsSeen.add(g);
        else if (raw && !userDisplaySet.has(raw)) {
          unmappedHits.push({ brandCae, supplierKey, rawModel: raw });
        }
      }
      for (const tr of slot.transformModels) {
        labels.push({ supplierKey, kind: 'transform', label: tr });
        const g = groupForLabel(tr, aliasToGroup);
        if (g) groupsSeen.add(g);
      }
    }

    if (groupsSeen.size > 1) {
      caeConflicts.push({
        brandCae,
        groups: [...groupsSeen],
        labels,
        suppliers: [...bucket.suppliers.keys()],
      });
    }
  }

  for (const group of USER_GROUPS) {
    const aliasHits = [];
    for (const [brandCae, bucket] of byBrandCae) {
      let matched = false;
      const detail = {};
      for (const [supplierKey, slot] of bucket.suppliers) {
        const allLabels = [...slot.rawModels, ...slot.transformModels];
        const hit = allLabels.filter((l) => groupForLabel(l, aliasToGroup) === group.display);
        if (hit.length) {
          matched = true;
          detail[supplierKey] = [...new Set(hit)];
        }
      }
      if (matched) aliasHits.push({ brandCae, detail });
    }
    groupCrossChecks.push({
      display: group.display,
      brandCaeCount: aliasHits.length,
      sample: aliasHits.slice(0, 2),
    });
  }

  const dedupeUnmapped = new Map();
  for (const hit of unmappedHits) {
    const k = `${hit.supplierKey}\0${hit.rawModel}`;
    if (!dedupeUnmapped.has(k)) dedupeUnmapped.set(k, { ...hit, brandCaeExamples: [] });
    const row = dedupeUnmapped.get(k);
    if (row.brandCaeExamples.length < 2) row.brandCaeExamples.push(hit.brandCae);
  }

  console.log(
    JSON.stringify(
      {
        note:
          'Конфликт = один brandCae попал в несколько ваших групп. unmapped = зимний Pirelli с CAE, модель не в списке.',
        groupCrossChecks,
        caeConflicts,
        unmappedBySupplier: [...dedupeUnmapped.values()].sort((a, b) =>
          a.supplierKey.localeCompare(b.supplierKey)
        ),
        totals: { brandCaesWithWinterPirelli: byBrandCae.size, caeConflicts: caeConflicts.length },
      },
      null,
      2
    )
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});