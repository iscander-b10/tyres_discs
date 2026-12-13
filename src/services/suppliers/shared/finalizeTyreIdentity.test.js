import { finalizeTyreIdentity } from './finalizeTyreIdentity';

/**
 * Моки: нет.
 * Реально: одна запись brand, model, индексов и title шины.
 * Риск: P1 — карточка и группа снова собирают имя из алиаса или теряют 88H.
 */

const fourtochki = {
  brand: 'Ikon',
  model: 'Character Eco (Nordman SX3)',
  season: 's',
  title: 'Ikon Character Eco (Nordman SX3) 88H',
  sizeTitle: '185/65R15',
  width: 185,
  profile: 65,
  diameter: 'R15',
};

const semisotnov = (brand) => ({
  brand,
  model: 'Tyres Character Eco',
  season: 's',
  title: `${brand} Tyres Character Eco 88H`,
  sizeTitle: '185/65R15',
  width: 185,
  profile: 65,
  diameter: 'R15',
});

describe('finalizeTyreIdentity', () => {
  test('второй вызов равен первому и не меняет исходную строку', () => {
    const raw = semisotnov('Ikon Tyres');
    const once = finalizeTyreIdentity(raw);
    const twice = finalizeTyreIdentity(once);

    expect(twice).toEqual(once);
    expect(raw.brand).toBe('Ikon Tyres');
    expect(raw.model).toBe('Tyres Character Eco');
    expect(raw.title).toBe('Ikon Tyres Tyres Character Eco 88H');
    expect(raw.sizeTitle).toBe('185/65R15');
  });

  test('два сырых написания Ikon дают один brand, model и title', () => {
    const fromFourtochki = finalizeTyreIdentity(fourtochki);
    const fromIkonTyres = finalizeTyreIdentity(semisotnov('Ikon Tyres'));
    const fromUpper = finalizeTyreIdentity(semisotnov('IKON TYRES'));
    const expected = {
      brand: 'Ikon',
      model: 'Character Eco',
      title: 'Ikon Character Eco 88H',
      loadIndex: '88',
      speedIndex: 'H',
    };

    expect(fromFourtochki).toMatchObject(expected);
    expect(fromIkonTyres).toMatchObject(expected);
    expect(fromUpper).toMatchObject(expected);
    expect(fromFourtochki.sizeTitle).toBe('185/65R15');
    expect(fromFourtochki.title).not.toContain('185');
    expect(fromFourtochki.profile).toBe(65);
  });

  test('Nordman SX3 остаётся отдельной моделью', () => {
    const item = finalizeTyreIdentity({
      brand: 'Ikon',
      model: 'Nordman SX3',
      season: 's',
      title: 'Ikon Nordman SX3 88H',
    });

    expect(item).toMatchObject({
      brand: 'Ikon',
      model: 'Nordman SX3',
      title: 'Ikon Nordman SX3 88H',
      loadIndex: '88',
      speedIndex: 'H',
    });
  });

  test('пустое поле индекса не подставляется, слово год в конце черновика не съедает 88H', () => {
    expect(
      finalizeTyreIdentity({
        brand: 'Ikon',
        model: 'Character Eco',
        season: 's',
        loadIndex: '88',
        speedIndex: '',
        title: 'черновик',
      }).title
    ).toBe('Ikon Character Eco 88');

    expect(
      finalizeTyreIdentity({
        brand: 'Ikon',
        model: 'Character Eco',
        season: 's',
        title: 'Ikon Character Eco 88H год',
      })
    ).toMatchObject({
      loadIndex: '88',
      speedIndex: 'H',
      title: 'Ikon Character Eco 88H год',
    });

    const withYear = finalizeTyreIdentity({
      brand: 'Ikon',
      model: 'Character Eco',
      season: 's',
      title: 'Ikon Character Eco 88H год',
    });
    expect(finalizeTyreIdentity(withYear)).toEqual(withYear);
    expect(withYear.sizeTitle).toBeUndefined();
  });
});
