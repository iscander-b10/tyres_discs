import { finalizeTyreIdentity } from '../shared/finalizeTyreIdentity';
import { transformTyres } from './transformers';

/**
 * Моки: нет.
 * Реально: сырые строки Выгрузка_Шины.Шина и finalizeTyreIdentity.
 * Риск: P1 — код модели снова срежется до буквы, индекс из Наименование потеряется.
 */

const row = (overrides) => ({
  Код: '1',
  Бренд: 'Yokohama',
  Модель: '',
  Наименование: '',
  Типоразмер: '205/55R16',
  Лето: 'Да',
  Шипы: 'нет',
  Остаток: 4,
  Цена: 5000,
  Фото: '',
  ...overrides,
});

const transformOne = (overrides) => {
  const [item] = transformTyres(
    { Выгрузка_Шины: { Шина: [row(overrides)] } },
    'ElistaIvanor'
  );
  return { item, card: finalizeTyreIdentity(item) };
};

describe('transformTyres (Семисотнов)', () => {
  test('V107 → канон Yokohama, индекс берётся из Наименование', () => {
    const { card } = transformOne({
      Модель: 'V107',
      Наименование: '275/45R20  Yokohama  V107  110Y',
      Типоразмер: '275/45R20',
    });

    expect(card).toMatchObject({
      brand: 'Yokohama',
      model: 'Advan Sport V107',
      loadIndex: '110',
      speedIndex: 'Y',
      title: 'Yokohama Advan Sport V107 110Y',
      width: 275,
      profile: 45,
      diameter: 'R20',
    });
  });

  test('V105S не режется до V: 105S — артикул, 93Y — индекс', () => {
    const { card } = transformOne({
      Модель: 'V105S',
      Наименование: '205/50R17  Yokohama  V105S  93Y',
      Типоразмер: '205/50R17',
    });

    expect(card.model).toBe('Advan Sport V105S');
    expect(card.model).not.toBe('V');
    expect(card).toMatchObject({
      loadIndex: '93',
      speedIndex: 'Y',
      title: 'Yokohama Advan Sport V105S 93Y',
    });
  });

  test('AE51H остаётся целиком, скорость в модели не подменяет 91V', () => {
    const { card } = transformOne({
      Модель: 'AE51H',
      Наименование: '225/45R18  Yokohama  AE51H  91V',
      Типоразмер: '225/45R18',
    });

    expect(card.model).toBe('BluEarth AE51H');
    expect(card).toMatchObject({
      loadIndex: '91',
      speedIndex: 'V',
      title: 'Yokohama BluEarth AE51H 91V',
    });
  });

  test('ES32A и G015 не теряют код, индекс только из хвоста наименования', () => {
    const es = transformOne({
      Модель: 'ES32A',
      Наименование: '225/50R17  Yokohama  ES32A  94V',
      Типоразмер: '225/50R17',
    }).card;
    const g015 = transformOne({
      Модель: 'G015 Geolandar A/T',
      Наименование: '215/65R16  Yokohama  G015  Geolandar A/T  98H',
      Типоразмер: '215/65R16',
    }).card;

    expect(es.model).toBe('BluEarth ES32A');
    expect(es).toMatchObject({ loadIndex: '94', speedIndex: 'V' });
    expect(g015.model).toBe('Geolandar A/T G015');
    expect(g015).toMatchObject({
      loadIndex: '98',
      speedIndex: 'H',
      title: 'Yokohama Geolandar A/T G015 98H',
    });
  });

  test('совпадение 105T у V105T — индекс отдельным токеном, модель целиком', () => {
    const { item, card } = transformOne({
      Модель: 'V105T',
      Наименование: '275/55R19  Yokohama  V105T  105T   год',
      Типоразмер: '275/55R19',
      Лето: 'Нет',
    });

    expect(item.title).toBe('Yokohama V105T 105T год');
    expect(card).toMatchObject({
      model: 'V105T',
      loadIndex: '105',
      speedIndex: 'T',
      title: 'Yokohama V105T 105T год',
      season: 'w',
    });
  });

  test('RUNFLAT в поле Модель снимается, runflat true', () => {
    const { item, card } = transformOne({
      Бренд: 'Maxxis',
      Модель: 'Maxxis SP-02 ArcticTrekker RUNFLAT нешипуемая',
      Наименование: '225/45R18  Maxxis  SP-02  91Q RF нешипуемая',
      Типоразмер: '225/45R18',
    });

    expect(item.runflat).toBe(true);
    expect(card.model).not.toMatch(/RUNFLAT/i);
    expect(card.model).toMatch(/SP-02 ArcticTrekker/);
  });

  test('RF и Белая надпись после индекса не прячут нагрузку и не входят в модель', () => {
    const yokohama = transformOne({
      Модель: 'V105S  RF',
      Наименование: '225/40R19  Yokohama  V105S  93Y RF',
      Типоразмер: '225/40R19',
    });
    const maxxis = transformOne({
      Бренд: 'Maxxis',
      Модель: 'Maxxis  AT980E',
      Наименование: '285/60R18  Maxxis  AT980E  118/115Q  Белая надпись',
      Типоразмер: '285/60R18',
    }).card;

    expect(yokohama.item.runflat).toBe(true);
    expect(yokohama.card).toMatchObject({
      model: 'Advan Sport V105S',
      loadIndex: '93',
      speedIndex: 'Y',
      title: 'Yokohama Advan Sport V105S 93Y',
    });
    expect(maxxis).toMatchObject({
      brand: 'Maxxis',
      model: 'AT980E',
      loadIndex: '118/115',
      speedIndex: 'Q',
      title: 'Maxxis AT980E 118/115Q',
    });
  });

  test('Hankook H750A и Continental 830P не режутся, индекс из Наименование', () => {
    const hankook = transformOne({
      Бренд: 'Hankook',
      Модель: 'Hankook  H750A',
      Наименование: '235/65R17  Hankook  H750A  108V год',
      Типоразмер: '235/65R17',
    }).card;
    const continental = transformOne({
      Бренд: 'Continental',
      Модель: 'Conti WinterContact TS 830P  нешипуемая',
      Наименование: '245/40R19  Continental WinterContact TS 830P  98V  нешипуемая год',
      Типоразмер: '245/40R19',
      Лето: 'Нет',
    }).card;

    expect(hankook).toMatchObject({
      brand: 'Hankook',
      model: 'H750A',
      loadIndex: '108',
      speedIndex: 'V',
      title: 'Hankook H750A 108V год',
    });
    expect(continental.model).toBe('Conti WinterContact TS 830P');
    expect(continental).toMatchObject({
      loadIndex: '98',
      speedIndex: 'V',
      title: 'Continental Conti WinterContact TS 830P 98V год',
    });
  });

  test('Кама: индекс только в Наименование, бренд не дублируется, кириллическая Н и «без шипа»', () => {
    const i502 = transformOne({
      Бренд: 'Кама',
      Модель: 'И-502',
      Наименование: 'c  225/85R15C  Кама  И-502  106P',
      Типоразмер: '225/85R15C',
    }).card;
    const euro = transformOne({
      Бренд: 'Кама',
      Модель: 'Кама EURO-519  без шипа',
      Наименование: '175/65R14  Кама Евро  (EURO-519)  82T  без шипа',
      Типоразмер: '175/65R14',
    }).card;
    const cyr = transformOne({
      Бренд: 'Кама',
      Модель: '365 (НК-241)',
      Наименование: '195/65R15  Кама-365 (НК-241) 91Н',
      Типоразмер: '195/65R15',
    }).card;

    expect(i502).toMatchObject({
      brand: 'Кама',
      model: 'И-502',
      loadIndex: '106',
      speedIndex: 'P',
      title: 'Кама И-502 106P',
      diameter: 'R15C',
    });
    expect(euro).toMatchObject({
      model: 'EURO-519',
      loadIndex: '82',
      speedIndex: 'T',
      title: 'Кама EURO-519 82T',
    });
    expect(cyr).toMatchObject({
      model: '365 (НК-241)',
      loadIndex: '91',
      speedIndex: 'H',
      title: 'Кама 365 (НК-241) 91H',
    });
  });

  test('Ikon остаётся канонической моделью, индекс из наименования', () => {
    const { card } = transformOne({
      Бренд: 'Ikon Tyres',
      Модель: 'Ikon Autograph Eco 3',
      Наименование: '175/70R13  Ikon Tyres  Autograph Eco 3  82T',
      Типоразмер: '175/70R13',
    });

    expect(card).toMatchObject({
      brand: 'Ikon',
      model: 'Autograph Eco 3',
      loadIndex: '82',
      speedIndex: 'T',
      title: 'Ikon Autograph Eco 3 82T',
    });
  });

  test('Nortec: 16A остаётся в модели, индекс 104/102R, а не 16A', () => {
    const { card } = transformOne({
      Бренд: 'Nortec',
      Модель: 'Nortec Rapid 16A',
      Наименование: 'c  185/75R16C  NORTEC (Rapid) 16A  104/102R  8PR (Китай)',
      Типоразмер: '185/75R16C',
    });

    expect(card).toMatchObject({
      brand: 'NorTec',
      model: 'Rapid 16A',
      loadIndex: '104/102',
      speedIndex: 'R',
      title: 'NorTec Rapid 16A 104/102R',
    });
  });

  test('пустая Модель берётся из Наименование, без индекса и б/к', () => {
    const { card } = transformOne({
      Бренд: 'Алтайшина',
      Модель: '',
      Наименование: '235/75R15  Алтай  FORWARD Safari 530  105P  б/к',
      Типоразмер: '235/75R15',
    });

    expect(card).toMatchObject({
      brand: 'Алтайшина',
      model: 'FORWARD Safari 530',
      loadIndex: '105',
      speedIndex: 'P',
      title: 'Алтайшина FORWARD Safari 530 105P',
    });
  });

  test('без индекса в строке второе значение не появляется', () => {
    const { card } = transformOne({
      Бренд: 'Алтайшина',
      Модель: 'ВЛИ-5',
      Наименование: '175/80-16С  Алтай   ВЛИ-5 кам.',
      Типоразмер: '175/80R16',
    });

    expect(card).toMatchObject({
      model: 'ВЛИ-5',
      loadIndex: null,
      speedIndex: null,
      title: 'Алтайшина ВЛИ-5',
    });
  });
});
