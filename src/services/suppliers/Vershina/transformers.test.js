import { finalizeTyreIdentity } from '../shared/finalizeTyreIdentity';
import { transformTyres } from './transformers';

const baseTyre = {
  cae: 'T731455',
  brand: 'IKON',
  model: 'AUTOGRAPH ECO 3',
  width: 185,
  height: 65,
  diameter: 15,
  commercial: 'Нет',
  season: 'Летние',
  thorn: 'Нет',
  runflat: 'Нет',
  price_opt: 4758,
  price_mic: 5860,
  stock_krd_main: 40,
  stock_stavropol: 40,
  photo: '',
};

describe('transformTyres (Вершина)', () => {
  test('title с 92H XL после finalize даёт индексы для группировки', () => {
    const [item] = transformTyres(
      {
        data: {
          tyres: [{ ...baseTyre, load_speed_index: '92H XL' }],
        },
      },
      'ElistaIvanor'
    );

    expect(item.title).toContain('92H');
    expect(item.title).not.toMatch(/\bXL\b/i);

    const finalized = finalizeTyreIdentity({ ...item, season: item.season });
    expect(finalized).toMatchObject({
      loadIndex: '92',
      speedIndex: 'H',
      title: 'Ikon Autograph Eco 3 92H',
    });
  });

  test('title из split load_index и speed_index без XL', () => {
    const [item] = transformTyres(
      {
        data: {
          tyres: [
            {
              ...baseTyre,
              load_speed_index: '',
              load_index: '93',
              speed_index: 'Y XL',
            },
          ],
        },
      },
      'ElistaIvanor'
    );

    const finalized = finalizeTyreIdentity({ ...item, season: item.season });
    expect(finalized.title).toBe('Ikon Autograph Eco 3 93Y');
    expect(finalized.loadIndex).toBe('93');
    expect(finalized.speedIndex).toBe('Y');
  });

  test('RUN FLAT в model: срез и runflat true даже при колонке Нет', () => {
    const [runFlat, gluedStar] = transformTyres(
      {
        data: {
          tyres: [
            {
              ...baseTyre,
              cae: 'RF1',
              brand: 'Pirelli',
              season: 'Зимние',
              model: 'SCORPION WINTER RUN FLAT',
              runflat: 'Нет',
              load_speed_index: '111V',
            },
            {
              ...baseTyre,
              cae: 'RF2',
              brand: 'Pirelli',
              season: 'Зимние',
              model: 'WINTER SOTTOZERO III RUN FLAT✩',
              runflat: 'Нет',
              load_speed_index: '97V',
            },
          ],
        },
      },
      'ElistaIvanor'
    );

    expect(runFlat.model).toBe('Scorpion Winter');
    expect(runFlat.runflat).toBe(true);
    expect(gluedStar.model).toBe('Winter Sottozero III');
    expect(gluedStar.runflat).toBe(true);
  });

  test('модель Yokohama: код из прайса проходит через канон лета', () => {
    const [v105s, ae51] = transformTyres(
      {
        data: {
          tyres: [
            {
              ...baseTyre,
              brand: 'Yokohama',
              model: 'V105S',
              load_speed_index: '93Y',
            },
            {
              ...baseTyre,
              cae: 'T2',
              brand: 'Yokohama',
              model: 'AE51',
              load_speed_index: '91H',
            },
          ],
        },
      },
      'ElistaIvanor'
    );

    expect(v105s.model).toBe('Advan Sport V105S');
    expect(ae51.model).toBe('BluEarth AE51');
  });
});