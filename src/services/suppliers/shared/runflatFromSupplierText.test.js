import {
  runflatFromSemisotnovTyreRow,
  runflatFromShinaSuTyreRow,
} from './runflatFromSupplierText';

describe('runflatFromShinaSuTyreRow', () => {
  test('Run Flat в модели или номенклатуре', () => {
    expect(
      runflatFromShinaSuTyreRow({
        Модель: 'P Zero Run Flat',
        Номенклатура: '245-40-20 Pirelli PZero',
      })
    ).toBe(true);
    expect(
      runflatFromShinaSuTyreRow({
        Модель: 'RXMotion U11',
        Номенклатура: '245-50-18 RoadX RXMOTION U11 Run Flat',
      })
    ).toBe(true);
  });

  test('обычная шина и FR (фрикционная) — false', () => {
    expect(
      runflatFromShinaSuTyreRow({
        Модель: 'Winter Ice Zero FR',
        Номенклатура: '185-65-15 Pirelli Winter Ice Zero Friction н-ш',
        Описание: 'ICE ZERO FR – фрикционная шина',
      })
    ).toBe(false);
    expect(
      runflatFromShinaSuTyreRow({
        Модель: 'Character Eco',
        Номенклатура: '185-65-15 Ikon Character Eco 88H',
      })
    ).toBe(false);
  });
});

describe('runflatFromSemisotnovTyreRow', () => {
  test('RUNFLAT в модели', () => {
    expect(
      runflatFromSemisotnovTyreRow({
        Модель: 'Maxxis SP-02 ArcticTrekker RUNFLAT нешипуемая',
        Наименование: '225/45R18 Maxxis SP-02 91Q RF нешипуемая',
      })
    ).toBe(true);
  });

  test('токен RF в наименовании', () => {
    expect(
      runflatFromSemisotnovTyreRow({
        Модель: 'Kumho PS71 RF',
        Наименование: '255/40R17 Kumho PS71 94W RF',
      })
    ).toBe(true);
    expect(
      runflatFromSemisotnovTyreRow({
        Модель: 'Pirelli P Zero Luxury Saloon RF',
        Наименование: '225/40R19 Pirelli P Zero Luxury Saloon 93Y RF ?',
      })
    ).toBe(true);
  });

  test('без RF / RunFlat — false', () => {
    expect(
      runflatFromSemisotnovTyreRow({
        Модель: 'Tyres Character Eco',
        Наименование: '185/65R15 Ikon Character Eco 88H',
      })
    ).toBe(false);
  });
});