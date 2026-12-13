import fs from 'fs';
import path from 'path';
import { STORE_PROFILES } from '../../../config/stores';
import { getMargin } from '../../dataTransformers';
import { transformTyres as transformFourtochkiTyres } from '../4tochki/transformers';
import { transformTyres as transformShinasuTyres } from '../ShinaSu/transformers';
import { transformTyres as transformVershinaTyres } from '../Vershina/transformers';
import { transformDiscs as transformSemisotnovDiscs } from '../semisotnov/transformers';
import { transformDiscs as transformShinserviceDiscs } from '../shinservice/transformers';
import {
  BRAND_CANON,
  collectUnknownBrands,
  resolveCanonicalBrand,
} from './brandCanonical';

const TRANSFORMER_FILES = [
  'shinservice/transformers.js',
  'semisotnov/transformers.js',
  '4tochki/transformers.js',
  'ShinaSu/transformers.js',
  'Vershina/transformers.js',
];

function fold(value) {
  return String(value).trim().replace(/\s+/g, ' ').toLowerCase();
}

function shinasuTyre(brand) {
  return {
    'Номенклатурная группа': 'Легковые шины',
    Код: '1',
    Бренд: brand,
    Модель: 'Autograph',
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
  };
}

function vershinaTyres(brand) {
  return {
    data: {
      tyres: [
        {
          cae: '1',
          brand,
          model: 'test',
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
}

function fourtochkiTyre(brand) {
  return {
    tires: [
      {
        cae: '1',
        brand,
        model: 'Breeze',
        width: 205,
        height: 55,
        diameter: '-16',
        season: 'Летняя',
        thorn: 'Нет',
        load_index: '91',
        speed_index: 'H',
        price_krd: 1000,
        rest_krd: 4,
        price_krd_rozn: 1,
        img_big_my: '',
        runflat: 'Нет',
      },
    ],
  };
}

describe('resolveCanonicalBrand', () => {
  test.each([
    ['IKON TYRES', 'Ikon', 'ikon'],
    ['ikon tyres', 'Ikon', 'ikon'],
    ['Ikon', 'Ikon', 'ikon'],
    ['IKON   TYRES', 'Ikon', 'ikon'],
    ['KAMA', 'Кама', 'kama'],
    ['Kama', 'Кама', 'kama'],
    ['Кама Евро', 'Кама', 'kama'],
    ['Кама   Евро', 'Кама', 'kama'],
    ['Кама', 'Кама', 'kama'],
    ['Hankook Laufenn', 'Laufenn', 'laufenn'],
    ['Pirelli Formula', 'Formula', 'formula'],
    ['Sailun RoadX', 'RoadX', 'roadx'],
    ['LEAO', 'LingLong Leao', 'linglong leao'],
    ['LingLong', 'LingLong Leao', 'linglong leao'],
    ['АШК', 'Алтайшина', 'altaishina'],
    ['Алтай', 'Алтайшина', 'altaishina'],
    ['БЕЛШИНА', 'Belshina', 'belshina'],
    ['BELSHINA', 'Belshina', 'belshina'],
    ['скад', 'SCAD', 'scad'],
    ['SKAD', 'SCAD', 'scad'],
    ['skad original', 'SCAD', 'scad'],
    ['кик', 'K&K', 'k&k'],
    ['K&K', 'K&K', 'k&k'],
    ['khomen', 'Khomen Wheels', 'khomen wheels'],
    ['Accuride Wheels', 'ACCURIDE', 'accuride'],
    ['mefro', 'MEFRO (Аккурайд/KRONPRINZ)', 'mefro'],
    ['d&amp;p', 'D&P', 'd&p'],
    ['D&P', 'D&P', 'd&p'],
    ['KAVIR TIRE', 'Kavir', 'kavir'],
    ['HIFLY', 'Hifly', 'hifly'],
    ['HiFly', 'Hifly', 'hifly'],
    ['NOKIAN TYRES', 'Nokian Tyres', 'nokian tyres'],
    ['Yokohama', 'Yokohama', 'yokohama'],
  ])('%s → display %s, key %s', (raw, display, key) => {
    expect(resolveCanonicalBrand(raw)).toEqual({ key, display, known: true });
  });

  test('неизвестный бренд остаётся как в прайсе после trim', () => {
    expect(resolveCanonicalBrand('  Foo   Bar  ')).toEqual({
      key: 'foo bar',
      display: 'Foo Bar',
      known: false,
    });
    expect(resolveCanonicalBrand('oNe weird BRAND')).toEqual({
      key: 'one weird brand',
      display: 'oNe weird BRAND',
      known: false,
    });
  });

  test('пустое и нестрока не становятся брендом', () => {
    for (const raw of ['', '   ', null, undefined, 12, {}]) {
      expect(resolveCanonicalBrand(raw)).toEqual({
        key: null,
        display: null,
        known: false,
      });
    }
  });

  test('display списков маржи совпадает со stores.js', () => {
    const pricing = STORE_PROFILES.ElistaIvanor.pricing;
    const displays = new Set(BRAND_CANON.map((entry) => entry.display));

    for (const name of [...pricing.russianBrands, ...pricing.importBrands]) {
      expect(displays.has(name)).toBe(true);
      expect(resolveCanonicalBrand(name)).toMatchObject({
        display: name,
        known: true,
      });
      expect(resolveCanonicalBrand(name.toUpperCase()).display).toBe(name);
    }
  });

  test('key латинский, lower, без повторных пробелов; алиас не дублирует display', () => {
    const keys = BRAND_CANON.map((entry) => entry.key);
    expect(new Set(keys).size).toBe(keys.length);

    for (const entry of BRAND_CANON) {
      expect(entry.key).toBe(entry.key.toLowerCase());
      expect(entry.key).toBe(entry.key.trim());
      expect(entry.key).not.toMatch(/\s{2,}/);
      expect(entry.key).toMatch(/^[\x20-\x7e]+$/);

      const displayFold = fold(entry.display);
      const aliasFolds = entry.aliases.map(fold);
      expect(new Set(aliasFolds).size).toBe(aliasFolds.length);
      expect(aliasFolds).not.toContain(displayFold);
    }
  });

  test('getMargin видит display канона: Кама 15, Michelin/Ikon 23, неизвестный 18', () => {
    expect(getMargin(resolveCanonicalBrand('KAMA').display)).toBe(15);
    expect(getMargin(resolveCanonicalBrand('Кама Евро').display)).toBe(15);
    expect(getMargin(resolveCanonicalBrand('Кама').display)).toBe(15);
    expect(getMargin(resolveCanonicalBrand('IKON TYRES').display)).toBe(23);
    expect(getMargin(resolveCanonicalBrand('Ikon').display)).toBe(23);
    expect(getMargin(resolveCanonicalBrand('Michelin').display)).toBe(23);
    expect(getMargin(resolveCanonicalBrand('NoSuchBrand').display)).toBe(18);
    expect(() => getMargin(resolveCanonicalBrand(null).display)).toThrow();
  });
});

describe('collectUnknownBrands', () => {
  test('уникальные неизвестные строки, отсортированные', () => {
    const result = collectUnknownBrands([
      'Ikon',
      'IKON TYRES',
      '  Foo  ',
      'Foo',
      'Барс',
      '',
      null,
      'Zeta',
      'Барс',
    ]);
    const expected = ['Foo', 'Zeta', 'Барс'].sort((a, b) => a.localeCompare(b, 'ru'));
    expect(result).toEqual(expected);
  });
});

describe('brand в transformers', () => {
  test('в файлах поставщиков нет локального normalizeBrand', () => {
    const dir = path.join(__dirname, '..');
    for (const rel of TRANSFORMER_FILES) {
      const src = fs.readFileSync(path.join(dir, rel), 'utf8');
      expect(src).not.toMatch(/normalizeBrand|normalizeDiscBrand/);
      expect(src).toMatch(/resolveCanonicalBrand/);
    }
  });

  test('ШинаСу: IKON TYRES и KAMA пишут display и маржу канона', () => {
    const [ikon] = transformShinasuTyres([shinasuTyre('IKON TYRES')]);
    expect(ikon.brand).toBe('Ikon');
    expect(ikon.sellingPrice).toBe(1230);

    const [kama] = transformShinasuTyres([shinasuTyre('KAMA')]);
    expect(kama.brand).toBe('Кама');
    expect(kama.sellingPrice).toBe(1150);
  });

  test('Форточки: Kama и Hankook Laufenn', () => {
    const [kama] = transformFourtochkiTyres(fourtochkiTyre('Kama'));
    expect(kama.brand).toBe('Кама');
    expect(kama.sellingPrice).toBe(1150);

    const [laufenn] = transformFourtochkiTyres(fourtochkiTyre('Hankook Laufenn'));
    expect(laufenn.brand).toBe('Laufenn');
    expect(laufenn.sellingPrice).toBe(1230);
  });

  test('Вершина не делает title case неизвестному бренду', () => {
    const [unknown] = transformVershinaTyres(vershinaTyres('oNe weird BRAND'));
    expect(unknown.brand).toBe('oNe weird BRAND');
    expect(unknown.sellingPrice).toBe(1180);

    const [nokian] = transformVershinaTyres(vershinaTyres('NOKIAN TYRES'));
    expect(nokian.brand).toBe('Nokian Tyres');
    expect(nokian.sellingPrice).toBe(1230);
  });

  test('диски: скад, кик и k&amp;k', () => {
    const [scad] = transformShinserviceDiscs({
      disk: [
        {
          sku: '1',
          brand: 'скад',
          model: 'Rim',
          diameter: '16 / 6.5J',
          type: 'Литой / Black',
          pn: 5,
          pcd: 114.3,
          et: 45,
          cb: 67.1,
          price: 1000,
          priceRetail: 1100,
          amountDetailed: [{ total: 4 }],
          amountTotal: 4,
          photoUrl: '',
        },
      ],
    });
    expect(scad.brand).toBe('SCAD');

    const [kk] = transformSemisotnovDiscs({
      Выгрузка_Диски: {
        Диск: [
          {
            Бренд: 'k&amp;k',
            Модель: 'model',
            Код: '1',
            Диаметр: '16',
            Ширина: '7',
            Болт_количество: '5',
            PCD: '112',
            ET: '45',
            DIA: '66.6',
            Цвет: 'black',
            Остаток: 1,
            Цена: 1000,
            Фото: '',
          },
        ],
      },
    });
    expect(kk.brand).toBe('K&K');
  });
});
