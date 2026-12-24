import { transformDiscs, transformTyres } from './transformers';

/**
 * Моки: console.warn.
 * Реально: строки первого листа ШинаСу.
 * Риск: P1 — пустая Сезонность снова станет летом или одна строка уронит transform.
 */

const tyreRow = (overrides = {}) => ({
  'Номенклатурная группа': 'Легковые шины',
  Код: '1',
  Бренд: 'Yokohama',
  Модель: 'V105S',
  Сезонность: 'лето',
  'Индекс нагрузки': '91',
  'Индекс скорости': 'H',
  Высота: '55',
  Ширина: '205',
  Номенклатура: 'шина',
  Диаметр: '16',
  'Наличие шипов': 'Нет',
  Фото: 'https://example.test/tyre.jpg',
  Цена: '1000.00',
  Количество: '4',
  ...overrides,
});

const discRow = (overrides = {}) => ({
  'Номенклатурная группа': 'Диски',
  Код: 'D1',
  Бренд: 'TREBL',
  Модель: '53B',
  Ширина: '6.5',
  Диаметр: '16',
  'Тип диска': 'Штампованный',
  DIA: '66.6',
  Вылет: '40',
  Цвет: 'silver',
  'Количество болтов': '5',
  'Диаметр отверстий': '112',
  Фото: 'https://example.test/disc.jpg',
  Цена: '5000.00',
  Количество: '2',
  ...overrides,
});

const withoutField = (row, field) => {
  const copy = { ...row };
  delete copy[field];
  return copy;
};

describe('transformTyres / transformDiscs (ШинаСу)', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    console.warn.mockRestore();
  });

  test('несколько валидных шин и одна без Сезонности → только валидные', () => {
    const broken = withoutField(
      tyreRow({
        Код: 'broken',
        Фото: 'https://secret.example/row.xlsx',
      }),
      'Сезонность'
    );

    const items = transformTyres([
      tyreRow({ Код: 'a', Сезонность: 'лето' }),
      tyreRow({ Код: 'b', Сезонность: 'зима' }),
      broken,
      tyreRow({ Код: 'c', Сезонность: 'зимняя' }),
      { 'Номенклатурная группа': 'Грузовые шины', Код: 'truck' },
      { 'Номенклатурная группа': 'Легковые шины', Код: '  ' },
    ]);

    expect(items.map((item) => item.code)).toEqual(['a', 'b', 'c']);
    expect(items.map((item) => item.season)).toEqual(['s', 'w', 'w']);
    expect(console.warn).toHaveBeenCalledTimes(1);
    const message = console.warn.mock.calls[0][0];
    expect(message).toBe('ШинаСу: пропущено строк (шины): 1; поля: Сезонность (1)');
    expect(message).not.toContain('broken');
    expect(message).not.toContain('secret.example');
  });

  test('пустая Сезонность не становится летом', () => {
    const items = transformTyres([
      tyreRow({ Код: 'empty', Сезонность: '' }),
      tyreRow({ Код: 'blank', Сезонность: '   ' }),
      tyreRow({ Код: 'nullish', Сезонность: null }),
    ]);

    expect(items).toEqual([]);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn.mock.calls[0][0]).toBe(
      'ШинаСу: пропущено строк (шины): 3; поля: Сезонность (3)'
    );
  });

  test('шина без Цены пропускается', () => {
    const items = transformTyres([
      tyreRow({ Код: 'ok' }),
      withoutField(
        tyreRow({ Код: 'no-price', Фото: 'https://secret.example/price' }),
        'Цена'
      ),
      tyreRow({ Код: 'spaces', Цена: '   ' }),
    ]);

    expect(items.map((item) => item.code)).toEqual(['ok']);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn.mock.calls[0][0]).toBe(
      'ШинаСу: пропущено строк (шины): 2; поля: Цена (2)'
    );
    expect(console.warn.mock.calls[0][0]).not.toContain('secret.example');
  });

  test('шина без индекса нагрузки или скорости пропускается', () => {
    const items = transformTyres([
      tyreRow({ Код: 'ok' }),
      withoutField(tyreRow({ Код: 'no-load' }), 'Индекс нагрузки'),
      tyreRow({ Код: 'no-speed', 'Индекс скорости': '' }),
    ]);

    expect(items.map((item) => item.code)).toEqual(['ok']);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn.mock.calls[0][0]).toBe(
      'ШинаСу: пропущено строк (шины): 2; поля: Индекс нагрузки (1), Индекс скорости (1)'
    );
  });

  test('диск без Цены пропускается, остальные диски остаются', () => {
    const items = transformDiscs([
      discRow({ Код: 'D1', Цена: '1000.00' }),
      discRow({ Код: 'D-bad', Цена: null, Фото: 'https://secret.example/disc' }),
      { 'Номенклатурная группа': 'Легковые шины', Код: 'tyre-row', Цена: '' },
      discRow({ Код: 'D2', Цена: '2500.50' }),
    ]);

    expect(items.map((item) => item.code)).toEqual(['D1', 'D2']);
    expect(items.map((item) => item.price)).toEqual([1000, 2500]);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn.mock.calls[0][0]).toBe(
      'ШинаСу: пропущено строк (диски): 1; поля: Цена (1)'
    );
    expect(console.warn.mock.calls[0][0]).not.toContain('D-bad');
    expect(console.warn.mock.calls[0][0]).not.toContain('secret.example');
  });

  test('Run Flat в Модели снимается из model, runflat остаётся true', () => {
    const [item] = transformTyres([
      tyreRow({
        Код: 'rf',
        Бренд: 'Pirelli',
        Модель: 'P Zero Run Flat',
        Номенклатура: '245-40-20 Pirelli PZero',
      }),
    ]);

    expect(item.runflat).toBe(true);
    expect(item.model).toBe('P Zero');
    expect(item.title).toBe('Pirelli P Zero 91H');
  });

  test('не-массив бросает ошибку', () => {
    expect(() => transformTyres(null)).toThrow('Неверная структура данных от ШинаСу');
    expect(() => transformTyres({})).toThrow('Неверная структура данных от ШинаСу');
    expect(() => transformDiscs(undefined)).toThrow(
      'Неверная структура данных от ШинаСу'
    );
    expect(() => transformDiscs('xlsx')).toThrow('Неверная структура данных от ШинаСу');
    expect(console.warn).not.toHaveBeenCalled();
  });
});
