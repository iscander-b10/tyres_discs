import { transformTyres as transformShinasuTyres } from '../ShinaSu/transformers';
import { transformTyres as transformVershinaTyres } from '../Vershina/transformers';
import {
  IKON_SUMMER_TYRE_MODELS,
  IKON_WINTER_TYRE_MODELS,
  YOKOHAMA_SUMMER_TYRE_MODELS,
  collectUnknownTyreModels,
  resolveCanonicalTyreModel,
} from './modelCanonical';

const IKON_SUMMER = { brand: 'Ikon', season: 's' };
const IKON_WINTER = { brand: 'Ikon', season: 'w' };
const YOKOHAMA_SUMMER = { brand: 'Yokohama', season: 's' };

describe('resolveCanonicalTyreModel — Ikon', () => {
  test.each([
    ['Magnetar AT', 'Magnetar A/T'],
    ['Magnetar A/t Lt', 'Magnetar A/T'],
    ['NORDMAN SC', 'Nordman SC'],
    ['Nordman Sc', 'Nordman SC'],
    ['Autograph Aqua 3 Suv', 'Autograph Aqua 3 SUV'],
    ['Tyres Character Eco', 'Character Eco'],
    ['Character Eco (Nordman SX3)', 'Character Eco'],
    ['Nordman SX3 (Character Eco)', 'Nordman SX3'],
    ['Nordman S2 SUV (Character Aqua SUV)', 'Nordman S2 SUV'],
    ['Character Aqua SUV (Nordman S2 SUV)', 'Character Aqua SUV'],
    ['Autograph Eco C3 (2023-2024)', 'Autograph Eco C3 (2023-2024)'],
    ['Autograph Eco C3', 'Autograph Eco C3'],
    ['Autograph Ultra 2 Suv', 'Autograph Ultra 2 SUV'],
    ['Nordman Sx3 23-24г', 'Nordman SX3'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, IKON_SUMMER)).toEqual({
      key: expect.any(String),
      display,
      known: true,
    });
  });

  test('голый display без алиаса', () => {
    expect(resolveCanonicalTyreModel('Autograph Eco 3', IKON_SUMMER).display).toBe(
      'Autograph Eco 3'
    );
  });

  test('неизвестная модель Ikon остаётся как есть', () => {
    expect(resolveCanonicalTyreModel('Future Model XY', IKON_SUMMER)).toEqual({
      key: 'future model xy',
      display: 'Future Model XY',
      known: false,
    });
  });

  test('вне scope Ikon не переписывается (known: false)', () => {
    expect(
      resolveCanonicalTyreModel('Magnetar AT', { brand: 'Michelin', season: 's' })
    ).toEqual({
      key: 'magnetar at',
      display: 'Magnetar AT',
      known: false,
    });
  });

  test('летний канон не срабатывает на зиме', () => {
    expect(resolveCanonicalTyreModel('Magnetar AT', IKON_WINTER)).toEqual({
      key: 'magnetar at',
      display: 'Magnetar AT',
      known: false,
    });
  });

  test('пустое значение', () => {
    expect(resolveCanonicalTyreModel('', IKON_SUMMER)).toEqual({
      key: null,
      display: null,
      known: false,
    });
  });

  test('ключи уникальны; алиас не дублирует display по lower', () => {
    for (const catalog of [IKON_SUMMER_TYRE_MODELS, IKON_WINTER_TYRE_MODELS]) {
      const keys = catalog.map((e) => e.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const entry of catalog) {
        const displayFold = entry.display.toLowerCase();
        for (const alias of entry.aliases) {
          expect(alias.toLowerCase()).not.toBe(displayFold);
        }
      }
    }
  });
});

describe('resolveCanonicalTyreModel — Ikon зима', () => {
  test.each([
    ['Character Ice 7 (Nordman 7)', 'Character Ice 7'],
    ['Nordman 7 (Character Ice 7)', 'Nordman 7'],
    ['Character Snow 2 (Nordman RS2)', 'Character Snow 2'],
    ['Nordman RS2 (Character Snow 2)', 'Nordman RS2'],
    ['Autograph Ice 10 Suv', 'Autograph Ice 10 SUV'],
    ['Nordman Rs2 Suv', 'Nordman RS2 SUV'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, IKON_WINTER)).toMatchObject({
      display,
      known: true,
    });
  });

  test('зимний канон не срабатывает на лете', () => {
    expect(resolveCanonicalTyreModel('Autograph Ice 9', IKON_SUMMER).known).toBe(
      false
    );
  });
});

describe('resolveCanonicalTyreModel — Yokohama лето', () => {
  test.each([
    ['Parada 2', 'Parada Spec-X PA02'],
    ['PA02', 'Parada Spec-X PA02'],
    ['PARADA Spec-X PA02', 'Parada Spec-X PA02'],
    ['AE51', 'BluEarth AE51'],
    ['AE51B', 'BluEarth AE51B'],
    ['V105S', 'Advan Sport V105S'],
    ['G015 Geolandar A/T', 'Geolandar A/T G015'],
    ['Geolandar AT G015', 'Geolandar A/T G015'],
    ['dB E70B', 'dB E70B'],
    ['E70B', 'BluEarth E70B'],
    ['dB decibel E70N', 'dB E70N'],
    ['E70N', 'BluEarth E70N'],
    ['Geolandar G94', 'Geolandar G94'],
    ['ADVAN Sport V107', 'Advan Sport V107'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, YOKOHAMA_SUMMER)).toEqual({
      key: expect.any(String),
      display,
      known: true,
    });
  });

  test('неизвестная модель Yokohama', () => {
    expect(resolveCanonicalTyreModel('Future XY', YOKOHAMA_SUMMER)).toEqual({
      key: 'future xy',
      display: 'Future XY',
      known: false,
    });
  });

  test('ключи уникальны; алиас не дублирует display по lower', () => {
    const keys = YOKOHAMA_SUMMER_TYRE_MODELS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of YOKOHAMA_SUMMER_TYRE_MODELS) {
      const displayFold = entry.display.toLowerCase();
      for (const alias of entry.aliases) {
        expect(alias.toLowerCase()).not.toBe(displayFold);
      }
    }
  });
});

describe('collectUnknownTyreModels', () => {
  test('только unknown в scope', () => {
    const out = collectUnknownTyreModels(
      ['Autograph Eco 3', 'Magnetar AT', 'Weird'],
      IKON_SUMMER
    );
    expect(out).toEqual(['Weird']);
  });
});

describe('transformTyres + modelCanonical', () => {
  test('ШинаСу: Magnetar AT → Magnetar A/T', () => {
    const [item] = transformShinasuTyres([
      {
        'Номенклатурная группа': 'Легковые шины',
        Код: '1',
        Бренд: 'IKON TYRES',
        Модель: 'Magnetar AT',
        Сезонность: 'лето',
        'Индекс нагрузки': '91',
        'Индекс скорости': 'H',
        Высота: '55',
        Ширина: '205',
        Номенклатура: 'шина',
        Диаметр: '16',
        'Наличие шипов': 'Нет',
        Фото: '',
        Цена: '1000.00',
        Количество: '4',
      },
    ]);
    expect(item.brand).toBe('Ikon');
    expect(item.model).toBe('Magnetar A/T');
  });

  test('Вершина: Eco C3 (2023-2024) отдельно от Eco C3', () => {
    const dated = {
      data: {
        tyres: [
          {
            cae: '1',
            brand: 'Ikon',
            model: 'Autograph Eco C3 (2023-2024)',
            width: 205,
            height: 55,
            diameter: 16,
            commercial: 'Нет',
            season: 'Летние',
            thorn: 'Нет',
            load_speed_index: '91H',
            price_opt: 1000,
            price_mic: 1,
            stock_krd_main: 1,
            stock_stavropol: 0,
            photo: '',
            runflat: 'Нет',
          },
        ],
      },
    };
    const plain = {
      data: {
        tyres: [
          {
            ...dated.data.tyres[0],
            cae: '2',
            model: 'Autograph Eco C3',
          },
        ],
      },
    };
    const [a] = transformVershinaTyres(dated);
    const [b] = transformVershinaTyres(plain);
    expect(a.model).toBe('Autograph Eco C3 (2023-2024)');
    expect(b.model).toBe('Autograph Eco C3');
  });
});