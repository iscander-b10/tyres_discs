const fs = require('fs');
const path = require('path');
const {
  buildTyreProductGroupId,
  groupTyreSearchItems,
} = require('./tyreProductGroup');

/**
 * Моки: нет.
 * Реально: отпечаток шины и группировка списка поиска.
 * Риск: P1 — одинаковые шины разных поставщиков остаются разными карточками
 * или чужой бренд склеивается из-за размера.
 */

const tyre = (overrides = {}) => ({
  id: 'row-1',
  brand: 'Michelin',
  model: 'Pilot Sport 4',
  width: 205,
  profile: 55,
  diameter: 'R16',
  loadIndex: '91',
  speedIndex: 'H',
  spikes: false,
  runflat: false,
  season: 's',
  amount: 4,
  sellingPrice: 5000,
  price: 4000,
  supplier: 'Шинсервис',
  title: 'Michelin Pilot Sport 4 91H',
  ...overrides,
});

describe('buildTyreProductGroupId', () => {
  test('ключ читает записанные brand и model и не схлопывает сырой алиас', () => {
    const summer = buildTyreProductGroupId(
      tyre({
        brand: 'Ikon',
        model: 'Character Eco',
        season: 's',
        loadIndex: '88',
        speedIndex: 'H',
      })
    );
    const sameStored = buildTyreProductGroupId(
      tyre({
        brand: ' IKON ',
        model: ' character eco ',
        season: 's',
        loadIndex: '88',
        speedIndex: 'H',
      })
    );
    const rawAlias = buildTyreProductGroupId(
      tyre({
        brand: 'Ikon Tyres',
        model: 'Tyres Character Eco',
        season: 's',
        loadIndex: '88',
        speedIndex: 'H',
      })
    );

    expect(summer).toBeTruthy();
    expect(summer).toBe(sameStored);
    expect(summer).not.toBe(rawAlias);
  });

  test('соседние модели и другой бренд того же размера не склеиваются', () => {
    const ice = buildTyreProductGroupId(
      tyre({
        brand: 'Ikon',
        model: 'Character Ice 7',
        season: 'w',
        spikes: true,
      })
    );
    const nordman = buildTyreProductGroupId(
      tyre({
        brand: 'Ikon',
        model: 'Nordman 7',
        season: 'w',
        spikes: true,
      })
    );
    const eco = buildTyreProductGroupId(
      tyre({
        brand: 'Ikon',
        model: 'Autograph Eco C3',
        season: 's',
      })
    );
    const ecoYear = buildTyreProductGroupId(
      tyre({
        brand: 'Ikon',
        model: 'Autograph Eco C3 (2023-2024)',
        season: 's',
      })
    );
    const michelin = buildTyreProductGroupId(tyre());

    expect(ice).not.toBe(nordman);
    expect(eco).not.toBe(ecoYear);
    expect(michelin).not.toBe(eco);
  });

  test('две одинаковые строки бренда без справочника моделей дают один ключ', () => {
    const first = buildTyreProductGroupId(
      tyre({ brand: 'NoName Tyres', model: 'Road Grip' })
    );
    const second = buildTyreProductGroupId(
      tyre({
        id: 'row-2',
        brand: 'NoName Tyres',
        model: 'road grip',
        supplier: 'Форточки',
      })
    );
    const otherSpelling = buildTyreProductGroupId(
      tyre({ brand: 'NoName Tyres', model: 'RoadGrip' })
    );

    expect(first).toBeTruthy();
    expect(first).toBe(second);
    expect(first).not.toBe(otherSpelling);
  });

  test('другой индекс, шипы, runflat, сезон, коммерческий диаметр или «год» — другой ключ', () => {
    const base = buildTyreProductGroupId(tyre({ brand: 'NoName Tyres', model: 'Road Grip' }));
    const ikon = buildTyreProductGroupId(
      tyre({ brand: 'Ikon', model: 'Autograph Eco 3', season: 's' })
    );

    const variants = [
      { loadIndex: '94' },
      { spikes: true },
      { runflat: true },
      { season: 'w' },
      { diameter: 'R16C' },
      { diameter: 'R16', commercial: true },
      { title: 'NoName Tyres Road Grip 91H год' },
    ];

    for (const patch of variants) {
      expect(buildTyreProductGroupId(tyre({ brand: 'NoName Tyres', model: 'Road Grip', ...patch }))).not.toBe(
        base
      );
      expect(
        buildTyreProductGroupId(
          tyre({ brand: 'Ikon', model: 'Autograph Eco 3', season: 's', ...patch })
        )
      ).not.toBe(ikon);
    }
  });

  test('пустая обязательная часть не получает общий ключ', () => {
    expect(
      buildTyreProductGroupId(
        tyre({ loadIndex: '', speedIndex: '', title: 'без индексов' })
      )
    ).toBeNull();
    expect(buildTyreProductGroupId(tyre({ width: null }))).toBeNull();
    expect(buildTyreProductGroupId(tyre({ spikes: null }))).toBeNull();
  });

  test('файл группировки не импортирует справочники и не разбирает title', () => {
    const source = fs.readFileSync(path.join(__dirname, 'tyreProductGroup.js'), 'utf8');
    expect(source).not.toMatch(/brandCanonical/);
    expect(source).not.toMatch(/modelCanonical/);
    expect(source).not.toMatch(/resolveCanonical/);
    expect(source).not.toMatch(/resolveCatalogLoadIndex/);
    expect(source).not.toMatch(/resolveCatalogSpeedIndex/);
    expect(source).not.toMatch(/formatTyreGroupTitle/);
    expect(source).not.toMatch(/\.brand\s*===/);
    expect(source).not.toMatch(/brand\s*===\s*['"]/);
  });
});

describe('groupTyreSearchItems', () => {
  test('три строки одного товара становятся одной группой, фильтр поставщика сужает offers', () => {
    const rows = [
      tyre({ id: 'a', supplier: 'Шинсервис', amount: 4, sellingPrice: 5100 }),
      tyre({ id: 'b', supplier: 'Форточки', amount: 0, sellingPrice: 4500 }),
      tyre({ id: 'c', supplier: 'Вершина', amount: 2, sellingPrice: 5300 }),
    ];

    const groups = groupTyreSearchItems(rows);
    expect(groups).toHaveLength(1);
    expect(groups[0].offers.map((offer) => offer.id)).toEqual(['a', 'c', 'b']);
    expect(groups[0].sortPrice).toBe(5100);

    const filtered = groupTyreSearchItems(rows, { supplier: 'Форточки' });
    expect(filtered).toHaveLength(1);
    expect(filtered[0].offers.map((offer) => offer.id)).toEqual(['b']);
  });

  test('один поставщик и один отпечаток сохраняют обе строки', () => {
    const groups = groupTyreSearchItems([
      tyre({ id: 'a', supplier: 'Шинсервис', sellingPrice: 5200 }),
      tyre({ id: 'b', supplier: 'Шинсервис', sellingPrice: 4800 }),
    ]);

    expect(groups).toHaveLength(1);
    expect(groups[0].offers.map((offer) => offer.id)).toEqual(['b', 'a']);
  });

  test('строки без отпечатка не склеиваются', () => {
    const groups = groupTyreSearchItems([
      tyre({ id: 'a', loadIndex: '', speedIndex: '', title: 'без индексов' }),
      tyre({ id: 'b', loadIndex: '', speedIndex: '', title: 'без индексов' }),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups.map((group) => group.offers)).toEqual([[expect.objectContaining({ id: 'a' })], [expect.objectContaining({ id: 'b' })]]);
  });

  test('если в наличии никого нет, sortPrice — минимальная розница', () => {
    const [group] = groupTyreSearchItems([
      tyre({ id: 'a', amount: 0, sellingPrice: 7000 }),
      tyre({ id: 'b', amount: 0, sellingPrice: 4300, supplier: 'Форточки' }),
    ]);

    expect(group.sortPrice).toBe(4300);
    expect(group.offers.map((offer) => offer.id)).toEqual(['b', 'a']);
  });

  test('title группы равен title строки, 88H и 91H, шип и runflat не склеиваются', () => {
    const base = {
      brand: 'Ikon',
      model: 'Character Eco',
      title: 'Ikon Character Eco 88H',
      loadIndex: '88',
      speedIndex: 'H',
    };
    const groups = groupTyreSearchItems([
      tyre({ id: 'h88', ...base }),
      tyre({ id: 'h91', ...base, loadIndex: '91', title: 'Ikon Character Eco 91H' }),
      tyre({ id: 'spike', ...base, spikes: true }),
      tyre({ id: 'runflat', ...base, runflat: true }),
    ]);

    expect(groups).toHaveLength(4);
    expect(groups.map((group) => group.title)).toEqual([
      'Ikon Character Eco 88H',
      'Ikon Character Eco 91H',
      'Ikon Character Eco 88H',
      'Ikon Character Eco 88H',
    ]);

    const withYear = groupTyreSearchItems([
      tyre({ id: 'new', ...base }),
      tyre({ id: 'old', ...base, title: 'Ikon Character Eco 88H год' }),
    ]);
    expect(withYear).toHaveLength(2);
    expect(withYear.map((group) => group.title).sort()).toEqual([
      'Ikon Character Eco 88H',
      'Ikon Character Eco 88H год',
    ]);
    expect(new Set(groups.map((group) => group.groupId)).size).toBe(4);
  });
});
