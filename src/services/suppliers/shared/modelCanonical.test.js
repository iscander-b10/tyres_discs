import { transformTyres as transformShinasuTyres } from '../ShinaSu/transformers';
import { transformTyres as transformVershinaTyres } from '../Vershina/transformers';
import { transformTyres as transformSemisotnovTyres } from '../semisotnov/transformers';
import { finalizeTyreIdentity } from './finalizeTyreIdentity';
import {
  IKON_SUMMER_TYRE_MODELS,
  IKON_WINTER_TYRE_MODELS,
  FORMULA_SUMMER_TYRE_MODELS,
  FORMULA_WINTER_TYRE_MODELS,
  GISLAVED_SUMMER_TYRE_MODELS,
  GISLAVED_WINTER_TYRE_MODELS,
  PIRELLI_SUMMER_TYRE_MODELS,
  PIRELLI_WINTER_TYRE_MODELS,
  YOKOHAMA_SUMMER_TYRE_MODELS,
  YOKOHAMA_WINTER_TYRE_MODELS,
  collectUnknownTyreModels,
  resolveCanonicalTyreModel,
} from './modelCanonical';

const IKON_SUMMER = { brand: 'Ikon', season: 's' };
const IKON_WINTER = { brand: 'Ikon', season: 'w' };
const YOKOHAMA_SUMMER = { brand: 'Yokohama', season: 's' };
const YOKOHAMA_WINTER = { brand: 'Yokohama', season: 'w' };
const PIRELLI_SUMMER = { brand: 'Pirelli', season: 's' };
const PIRELLI_WINTER = { brand: 'Pirelli', season: 'w' };
const FORMULA_SUMMER = { brand: 'Formula', season: 's' };
const FORMULA_WINTER = { brand: 'Formula', season: 'w' };
const GISLAVED_SUMMER = { brand: 'Gislaved', season: 's' };
const GISLAVED_WINTER = { brand: 'Gislaved', season: 'w' };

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
    for (const catalog of [
      YOKOHAMA_SUMMER_TYRE_MODELS,
      YOKOHAMA_WINTER_TYRE_MODELS,
    ]) {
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

describe('resolveCanonicalTyreModel — Yokohama зима', () => {
  test.each([
    ['V907', 'Advan Winter V907'],
    ['Advan Winter V907', 'Advan Winter V907'],
    ['V905', 'BluEarth Winter V905'],
    ['BluEarth*Winter V905', 'BluEarth Winter V905'],
    ['V906', 'BluEarth Winter V906'],
    ['BluEarth*Winter V906', 'BluEarth Winter V906'],
    ['BluEarth Winter V906', 'BluEarth Winter V906'],
    ['G073', 'Geolandar i/T-S G073'],
    ['Geolandar I/T (G073)', 'Geolandar i/T-S G073'],
    ['Geolandar I/T-S G073', 'Geolandar i/T-S G073'],
    ['G075', 'iceGUARD G075'],
    ['IceGuard G075', 'iceGUARD G075'],
    ['iceGuard Studless G075', 'iceGUARD G075'],
    ['G075 (2016-2020)', 'iceGUARD G075 (2016-2020)'],
    ['IceGUARD SUV G075', 'IceGUARD G075 SUV'],
    ['IG30', 'iceGUARD IG30'],
    ['IG50', 'iceGUARD IG50'],
    ['IceGUARD IG-50', 'iceGUARD IG50'],
    ['IG50+', 'iceGUARD IG50 PLUS'],
    ['Ice Guard IG50 plus', 'iceGUARD IG50 PLUS'],
    ['iceGuard Studless iG50+', 'iceGUARD IG50 PLUS'],
    ['IG55', 'iceGUARD IG55'],
    ['Ice Guard IG55', 'iceGUARD IG55'],
    ['iceGuard Stud iG55', 'iceGUARD IG55'],
    ['IceGUARD IG-55', 'iceGUARD IG55'],
    ['IG60', 'iceGUARD IG60'],
    ['IceGuard IG60', 'iceGUARD IG60'],
    ['IceGuard Studless IG60', 'iceGUARD IG60'],
    ['iceGuard Studless iG60', 'iceGUARD IG60'],
    ['IceGUARD IG-60', 'iceGUARD IG60'],
    ['IG60A', 'iceGUARD IG60A'],
    ['iceGuard Studless iG60A', 'iceGUARD IG60A'],
    ['IceGUARD IG-60A', 'iceGUARD IG60A'],
    ['IG65', 'iceGUARD IG65'],
    ['Ice Guard IG65', 'iceGUARD IG65'],
    ['iceGuard Stud iG65', 'iceGUARD IG65'],
    ['IceGUARD IG-65', 'iceGUARD IG65'],
    ['IG70', 'iceGUARD IG70'],
    ['Ice Guard IG70', 'iceGUARD IG70'],
    ['iceGuard iG70', 'iceGUARD IG70'],
    ['iceGUARD iG-70', 'iceGUARD IG70'],
    ['IG70A', 'iceGUARD IG70A'],
    ['Ice Guard IG70A', 'iceGUARD IG70A'],
    ['iceGUARD iG-70A', 'iceGUARD IG70A'],
    ['V902', 'W.drive V902'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, YOKOHAMA_WINTER)).toEqual({
      key: expect.any(String),
      display,
      known: true,
    });
  });

  test('IG50 и IG50 PLUS не сливаются', () => {
    expect(resolveCanonicalTyreModel('IG50', YOKOHAMA_WINTER).display).toBe(
      'iceGUARD IG50'
    );
    expect(resolveCanonicalTyreModel('IG50+', YOKOHAMA_WINTER).display).toBe(
      'iceGUARD IG50 PLUS'
    );
  });

  test('зимний канон не срабатывает на лете', () => {
    expect(resolveCanonicalTyreModel('IG65', YOKOHAMA_SUMMER).known).toBe(false);
  });
});

describe('resolveCanonicalTyreModel — Formula лето', () => {
  test.each([
    ['Energy', 'Energy'],
    ['ENERGY', 'Energy'],
    ['Formula Energy', 'Energy'],
    ['Formula  Energy', 'Energy'],
    ['Energy (2023-2024)', 'Energy (2023-2024)'],
    ['ENERGY 2023-2024', 'Energy (2023-2024)'],
    ['Rosso', 'Rosso'],
    ['ROSSO', 'Rosso'],
    ['Formula Rosso', 'Rosso'],
    ['Formula  Rosso', 'Rosso'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, FORMULA_SUMMER)).toEqual({
      key: expect.any(String),
      display,
      known: true,
    });
  });

  test('летний канон Formula не срабатывает на зиме', () => {
    expect(resolveCanonicalTyreModel('ROSSO', { brand: 'Formula', season: 'w' })).toEqual({
      key: 'rosso',
      display: 'ROSSO',
      known: false,
    });
  });

  test('ключи уникальны; алиас не дублирует display по lower', () => {
    for (const catalog of [FORMULA_SUMMER_TYRE_MODELS]) {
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

describe('resolveCanonicalTyreModel — Gislaved лето', () => {
  test.each([
    ['Active Control', 'Active Control'],
    ['ActiveControl', 'Active Control'],
    ['ACTIVECONTROL', 'Active Control'],
    ['Eco Control', 'Eco Control'],
    ['EcoControl', 'Eco Control'],
    ['ECOCONTROL', 'Eco Control'],
    ['Premium Control', 'Premium Control'],
    ['PremiumControl', 'Premium Control'],
    ['PREMIUMCONTROL', 'Premium Control'],
    ['Terra Control', 'Terra Control'],
    ['TerraControl', 'Terra Control'],
    ['TERRACONTROL', 'Terra Control'],
    ['Terra Control ATR', 'Terra Control ATR'],
    ['TerraControl ATR', 'Terra Control ATR'],
    ['TERRACONTROL ATR', 'Terra Control ATR'],
    ['Ultra Control', 'Ultra Control'],
    ['UltraControl', 'Ultra Control'],
    ['ULTRACONTROL', 'Ultra Control'],
    ['One C', 'One C'],
    ['ONE C', 'One C'],
    ['One HT', 'One HT'],
    ['ONE HT', 'One HT'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, GISLAVED_SUMMER)).toEqual({
      key: expect.any(String),
      display,
      known: true,
    });
  });

  test('ключи уникальны; алиас не дублирует display по lower', () => {
    const keys = GISLAVED_SUMMER_TYRE_MODELS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of GISLAVED_SUMMER_TYRE_MODELS) {
      const displayFold = entry.display.toLowerCase();
      for (const alias of entry.aliases) {
        expect(alias.toLowerCase()).not.toBe(displayFold);
      }
    }
  });
});

describe('resolveCanonicalTyreModel — Gislaved зима', () => {
  test.each([
    ['ArcticControl', 'Arctic Control'],
    ['ARCTICCONTROL', 'Arctic Control'],
    ['IceControl', 'Ice Control'],
    ['SpikeControl SUV', 'Spike Control SUV'],
    ['Nord Frost 200', 'Nord Frost 200'],
    ['NORD*FROST 200', 'Nord Frost 200'],
    ['NORD*FROST 200 HD', 'Nord Frost 200'],
    ['NORD*FROST 200 SUV', 'Nord Frost 200 SUV'],
    ['Nord Frost VAN', 'Nord Frost VAN'],
    ['Nord Frost VAN2', 'Nord Frost Van 2'],
    ['NORD*FROST VAN 2', 'Nord Frost Van 2'],
    ['SOFT*FROST 200', 'Soft Frost 200'],
    ['ONE W', 'One W'],
    ['VANCONTROL ARCTIC', 'VanControl Arctic'],
    ['VANCONTROL ICE', 'VanControl Ice'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, GISLAVED_WINTER)).toEqual({
      key: expect.any(String),
      display,
      known: true,
    });
  });

  test('летний канон Gislaved не срабатывает на зиме', () => {
    expect(resolveCanonicalTyreModel('EcoControl', GISLAVED_WINTER)).toEqual({
      key: 'ecocontrol',
      display: 'EcoControl',
      known: false,
    });
  });

  test('ключи уникальны; алиас не дублирует display по lower', () => {
    const keys = GISLAVED_WINTER_TYRE_MODELS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of GISLAVED_WINTER_TYRE_MODELS) {
      const displayFold = entry.display.toLowerCase();
      for (const alias of entry.aliases) {
        expect(alias.toLowerCase()).not.toBe(displayFold);
      }
    }
  });
});

describe('resolveCanonicalTyreModel — Formula зима', () => {
  test.each([
    ['Ice', 'Ice'],
    ['ICE', 'Ice'],
    ['Formula  Ice  шип.', 'Ice'],
    ['Ice Fr', 'Ice FR'],
    ['Ice FR', 'Ice FR'],
    ['Ice Friction нешип', 'Ice FR'],
    ['ICE FRICTION', 'Ice FR'],
    ['Formula  Ice Friction нешип', 'Ice FR'],
    ['Ice FR (2024-2025)', 'Ice FR (2024-2025)'],
    ['ICE FRICTION (2024-2025 спец)', 'Ice FR (2024-2025)'],
    ['For Winter (2022)', 'For Winter (2022)'],
    ['FOR WINTER (2022)', 'For Winter (2022)'],
    ['FOR WINTER', 'For Winter (2022)'],
    ['Winter', 'For Winter (2022)'],
    ['Formula  Winter', 'For Winter (2022)'],
  ])('%s → %s', (raw, display) => {
    expect(resolveCanonicalTyreModel(raw, FORMULA_WINTER)).toEqual({
      key: expect.any(String),
      display,
      known: true,
    });
  });

  test('летний канон Formula не срабатывает на зиме', () => {
    expect(resolveCanonicalTyreModel('Energy', FORMULA_WINTER)).toEqual({
      key: 'energy',
      display: 'Energy',
      known: false,
    });
  });

  test('ключи уникальны; алиас не дублирует display по lower', () => {
    const keys = FORMULA_WINTER_TYRE_MODELS.map((e) => e.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const entry of FORMULA_WINTER_TYRE_MODELS) {
      const displayFold = entry.display.toLowerCase();
      for (const alias of entry.aliases) {
        expect(alias.toLowerCase()).not.toBe(displayFold);
      }
    }
  });
});

describe('resolveCanonicalTyreModel — Pirelli лето', () => {
  test.each([
    ['Cinturato P1', 'Cinturato P1', 'cinturato p1'],
    ['CINTURATO P1', 'Cinturato P1', 'cinturato p1'],
    ['CINTURATO P1 (KS)', 'Cinturato P1', 'cinturato p1'],
    ['Cinturato P1 Verde', 'Cinturato P1', 'cinturato p1'],
    ['P1cintVerde', 'Cinturato P1', 'cinturato p1'],
    ['CINTURATO P1 VERDE', 'Cinturato P1', 'cinturato p1'],
    ['Cinturato P7', 'Cinturato P7', 'cinturato p7'],
    ['CINTURATO P7', 'Cinturato P7', 'cinturato p7'],
    ['P7cint', 'Cinturato P7', 'cinturato p7'],
    ['Cinturato P7 NEW', 'Cinturato P7 New (P7C2)', 'cinturato p7 new (p7c2)'],
    ['P7C2cint', 'Cinturato P7 New (P7C2)', 'cinturato p7 new (p7c2)'],
    ['Cinturato P7 (P7C2)', 'Cinturato P7 New (P7C2)', 'cinturato p7 new (p7c2)'],
    [
      'Cinturato P7 NEW (P7C2)',
      'Cinturato P7 New (P7C2)',
      'cinturato p7 new (p7c2)',
    ],
    [
      'CINTURATO-P7 (P7C2)',
      'Cinturato P7 New (P7C2)',
      'cinturato p7 new (p7c2)',
    ],
    [
      'Cinturato P7 ELT',
      'Cinturato P7 ELT',
      'cinturato p7 elt',
    ],
    [
      'CINTURATO P7 elt',
      'Cinturato P7 ELT',
      'cinturato p7 elt',
    ],
    ['Powergy', 'Powergy', 'powergy'],
    ['POWERGY', 'Powergy', 'powergy'],
    ['P Zero', 'P Zero', 'p zero'],
    ['P ZERO', 'P Zero', 'p zero'],
    ['P ZERO (MO)', 'P Zero', 'p zero'],
    ['P ZERO (MOE)', 'P Zero', 'p zero'],
    ['P ZERO (N0)', 'P Zero', 'p zero'],
    ['P ZERO (N1)', 'P Zero', 'p zero'],
    ['P ZERO (RO1)', 'P Zero', 'p zero'],
    ['P ZERO ✩', 'P Zero', 'p zero'],
    ['P Zero (PZ4)', 'P Zero (PZ4)', 'p zero (pz4)'],
    ['PZ4', 'P Zero (PZ4)', 'p zero (pz4)'],
    ['P-ZERO (PZ4)', 'P Zero (PZ4)', 'p zero (pz4)'],
    ['P-ZERO (PZ4)(KS)', 'P Zero (PZ4)', 'p zero (pz4)'],
    ['P-ZERO (PZ4) elt', 'P Zero (PZ4)', 'p zero (pz4)'],
    [
      'P Zero (PZ4) Luxury Saloon',
      'P Zero (PZ4) Luxury Saloon',
      'p zero (pz4) luxury saloon',
    ],
    [
      'P ZERO PZ4 LUXURY SALOON',
      'P Zero (PZ4) Luxury Saloon',
      'p zero (pz4) luxury saloon',
    ],
    [
      'P Zero Luxury Saloon',
      'P Zero (PZ4) Luxury Saloon',
      'p zero (pz4) luxury saloon',
    ],
    [
      'P Zero L.S. (Luxury Saloon)',
      'P Zero (PZ4) Luxury Saloon',
      'p zero (pz4) luxury saloon',
    ],
    [
      'P Zero (PZ4) Sports Car',
      'P Zero (PZ4) Sports Car',
      'p zero (pz4) sports car',
    ],
    [
      'P ZERO PZ4 SPORTS CAR',
      'P Zero (PZ4) Sports Car',
      'p zero (pz4) sports car',
    ],
    ['P Zero Sports Car', 'P Zero (PZ4) Sports Car', 'p zero (pz4) sports car'],
    [
      'P Zero (PZ4) Noise cancelling system',
      'P Zero (PZ4) Noise cancelling system',
      'p zero (pz4) noise cancelling system',
    ],
    [
      'PZ4 Noise cancelling system',
      'P Zero (PZ4) Noise cancelling system',
      'p zero (pz4) noise cancelling system',
    ],
    [
      'P ZERO ncs',
      'P Zero (PZ4) Noise cancelling system',
      'p zero (pz4) noise cancelling system',
    ],
    [
      'P-ZERO (PZ4) ncs',
      'P Zero (PZ4) Noise cancelling system',
      'p zero (pz4) noise cancelling system',
    ],
    [
      'P-ZERO (PZ4) ncs (KS)',
      'P Zero (PZ4) Noise cancelling system',
      'p zero (pz4) noise cancelling system',
    ],
    [
      'P Zero (PZ4) (2019)',
      'P Zero (PZ4) (2019)',
      'p zero (pz4) (2019)',
    ],
    [
      'P-ZERO (PZ4) (2019)',
      'P Zero (PZ4) (2019)',
      'p zero (pz4) (2019)',
    ],
    ['Scorpion', 'Scorpion', 'scorpion'],
    ['SCORPION', 'Scorpion', 'scorpion'],
    ['Scorpion Verde', 'Scorpion Verde', 'scorpion verde'],
    ['SCORPION VERDE', 'Scorpion Verde', 'scorpion verde'],
    ['S-VERD', 'Scorpion Verde', 'scorpion verde'],
    [
      'SCORPION VERDE (MO)',
      'Scorpion Verde',
      'scorpion verde',
    ],
    [
      'SCORPION VERDE (VOL)',
      'Scorpion Verde',
      'scorpion verde',
    ],
    [
      'SCORPION VERDE s-i',
      'Scorpion Verde',
      'scorpion verde',
    ],
    [
      'Scorpion All Terrain Plus',
      'Scorpion All Terrain Plus',
      'scorpion all terrain plus',
    ],
    [
      'S-A/T +',
      'Scorpion All Terrain Plus',
      'scorpion all terrain plus',
    ],
    [
      'SCORPION All Terrain +',
      'Scorpion All Terrain Plus',
      'scorpion all terrain plus',
    ],
    [
      'SCORPION A/T+',
      'Scorpion All Terrain Plus',
      'scorpion all terrain plus',
    ],
    [
      'SCORPION A/T+ (KS)',
      'Scorpion All Terrain Plus',
      'scorpion all terrain plus',
    ],
    ['Scorpion ATR', 'Scorpion ATR', 'scorpion atr'],
    ['SCORPION ATR', 'Scorpion ATR', 'scorpion atr'],
    ['S-ATR', 'Scorpion ATR', 'scorpion atr'],
    ['Scorpion MS', 'Scorpion MS', 'scorpion ms'],
    ['SCORPION MS', 'Scorpion MS', 'scorpion ms'],
    [
      'Scorpion Verde All Season',
      'Scorpion Verde All Season',
      'scorpion verde all season',
    ],
    [
      'Scorpion Verde All-Season',
      'Scorpion Verde All Season',
      'scorpion verde all season',
    ],
    [
      'SCORPION VERDE ALL SEASON',
      'Scorpion Verde All Season',
      'scorpion verde all season',
    ],
    ['S-VEas', 'Scorpion Verde All Season', 'scorpion verde all season'],
    [
      'SCORPION VERDE ALL SEASON (KS)',
      'Scorpion Verde All Season',
      'scorpion verde all season',
    ],
    [
      'SCORPION VERDE ALL SEASON (LR)',
      'Scorpion Verde All Season',
      'scorpion verde all season',
    ],
    ['P Zero Rosso', 'P Zero Rosso', 'p zero rosso'],
    ['P ZERO ROSSO', 'P Zero Rosso', 'p zero rosso'],
    ['Carrier', 'Carrier', 'carrier'],
    ['CARRIER', 'Carrier', 'carrier'],
    [
      'Cinturato All Season SF 2',
      'Cinturato All Season SF 2',
      'cinturato all season sf 2',
    ],
    [
      'CINTURATO ALL SEASON SF 2',
      'Cinturato All Season SF 2',
      'cinturato all season sf 2',
    ],
    ['Scorpion Zero', 'Scorpion Zero', 'scorpion zero'],
    ['S-ZERO', 'Scorpion Zero', 'scorpion zero'],
    ['S-ZERO (MO1)', 'Scorpion Zero', 'scorpion zero'],
    [
      'Scorpion Zero Asimmetrico',
      'Scorpion Zero Asimmetrico',
      'scorpion zero asimmetrico',
    ],
    ['S-ZERO a', 'Scorpion Zero Asimmetrico', 'scorpion zero asimmetrico'],
    [
      'Scorpion Zero All Season',
      'Scorpion Zero All Season',
      'scorpion zero all season',
    ],
    [
      'Scorpion Zero All-Season',
      'Scorpion Zero All Season',
      'scorpion zero all season',
    ],
    [
      'Scorpion Zero All Season Noise cancelling system',
      'Scorpion Zero All Season Noise cancelling system',
      'scorpion zero all season noise cancelling system',
    ],
  ])('%s → %s', (raw, display, key) => {
    expect(resolveCanonicalTyreModel(raw, PIRELLI_SUMMER)).toEqual({
      key,
      display,
      known: true,
    });
  });

  test('Cinturato P7, P7 New (P7C2) и P7 ELT не сливаются', () => {
    expect(resolveCanonicalTyreModel('P7cint', PIRELLI_SUMMER).display).toBe(
      'Cinturato P7'
    );
    expect(resolveCanonicalTyreModel('P7C2cint', PIRELLI_SUMMER).display).toBe(
      'Cinturato P7 New (P7C2)'
    );
    expect(
      resolveCanonicalTyreModel('CINTURATO P7 elt', PIRELLI_SUMMER).display
    ).toBe('Cinturato P7 ELT');
    expect(
      resolveCanonicalTyreModel('CINTURATO ALL SEASON SF 2', PIRELLI_SUMMER).display
    ).toBe('Cinturato All Season SF 2');
    expect(resolveCanonicalTyreModel('Cinturato P7', PIRELLI_SUMMER).display).not.toBe(
      'Cinturato All Season SF 2'
    );
  });

  test('неизвестная модель Pirelli остаётся как есть', () => {
    expect(resolveCanonicalTyreModel('Sottozero Ice', PIRELLI_SUMMER)).toEqual({
      key: 'sottozero ice',
      display: 'Sottozero Ice',
      known: false,
    });
  });

  test('P Zero и P Zero (PZ4) не сливаются', () => {
    expect(resolveCanonicalTyreModel('P ZERO (MO)', PIRELLI_SUMMER).display).toBe(
      'P Zero'
    );
    expect(resolveCanonicalTyreModel('PZ4', PIRELLI_SUMMER).display).toBe(
      'P Zero (PZ4)'
    );
    expect(resolveCanonicalTyreModel('P Zero Rosso', PIRELLI_SUMMER).display).toBe(
      'P Zero Rosso'
    );
    expect(resolveCanonicalTyreModel('P ZERO (MO)', PIRELLI_SUMMER).display).not.toBe(
      'P Zero Rosso'
    );
    expect(resolveCanonicalTyreModel('P-ZERO (PZ4)', PIRELLI_SUMMER).display).toBe(
      'P Zero (PZ4)'
    );
    expect(
      resolveCanonicalTyreModel('P Zero Luxury Saloon', PIRELLI_SUMMER).display
    ).toBe('P Zero (PZ4) Luxury Saloon');
    expect(
      resolveCanonicalTyreModel('P Zero Sports Car', PIRELLI_SUMMER).display
    ).toBe('P Zero (PZ4) Sports Car');
    expect(
      resolveCanonicalTyreModel('P-ZERO (PZ4) ncs', PIRELLI_SUMMER).display
    ).toBe('P Zero (PZ4) Noise cancelling system');
    expect(
      resolveCanonicalTyreModel('P-ZERO (PZ4) (2019)', PIRELLI_SUMMER).display
    ).toBe('P Zero (PZ4) (2019)');
    expect(
      resolveCanonicalTyreModel('P-ZERO (PZ4) elt', PIRELLI_SUMMER).display
    ).toBe('P Zero (PZ4)');
    expect(resolveCanonicalTyreModel('SCORPION', PIRELLI_SUMMER).display).toBe('Scorpion');
    expect(resolveCanonicalTyreModel('SCORPION', PIRELLI_SUMMER).display).not.toBe(
      'Scorpion Verde'
    );
    expect(resolveCanonicalTyreModel('S-VERD', PIRELLI_SUMMER).display).toBe(
      'Scorpion Verde'
    );
    expect(resolveCanonicalTyreModel('Scorpion', PIRELLI_SUMMER).display).not.toBe(
      'Scorpion Verde'
    );
    expect(
      resolveCanonicalTyreModel('Scorpion Verde All-Season', PIRELLI_SUMMER).display
    ).toBe('Scorpion Verde All Season');
    expect(resolveCanonicalTyreModel('S-VERD', PIRELLI_SUMMER).display).not.toBe(
      'Scorpion Verde All Season'
    );
    expect(resolveCanonicalTyreModel('S-ZERO (MO1)', PIRELLI_SUMMER).display).toBe(
      'Scorpion Zero'
    );
    expect(resolveCanonicalTyreModel('S-ZERO a', PIRELLI_SUMMER).display).toBe(
      'Scorpion Zero Asimmetrico'
    );
    expect(resolveCanonicalTyreModel('S-ZERO (MO1)', PIRELLI_SUMMER).display).not.toBe(
      'Scorpion Zero Asimmetrico'
    );
    expect(resolveCanonicalTyreModel('S-ZERO', PIRELLI_SUMMER).display).not.toBe(
      'Scorpion Zero Asimmetrico'
    );
    expect(resolveCanonicalTyreModel('S-A/T +', PIRELLI_SUMMER).display).toBe(
      'Scorpion All Terrain Plus'
    );
    expect(resolveCanonicalTyreModel('S-ATR', PIRELLI_SUMMER).display).toBe(
      'Scorpion ATR'
    );
    expect(resolveCanonicalTyreModel('S-A/T +', PIRELLI_SUMMER).display).not.toBe(
      'Scorpion ATR'
    );
    expect(resolveCanonicalTyreModel('SCORPION MS', PIRELLI_SUMMER).display).toBe(
      'Scorpion MS'
    );
    expect(
      resolveCanonicalTyreModel('Scorpion Zero All Season', PIRELLI_SUMMER).display
    ).toBe('Scorpion Zero All Season');
    expect(
      resolveCanonicalTyreModel(
        'Scorpion Zero All Season Noise cancelling system',
        PIRELLI_SUMMER
      ).display
    ).toBe('Scorpion Zero All Season Noise cancelling system');
    expect(
      resolveCanonicalTyreModel('Scorpion Zero All Season', PIRELLI_SUMMER).display
    ).not.toBe('Scorpion Zero All Season Noise cancelling system');
  });

  test('летний канон не срабатывает на зиме', () => {
    expect(resolveCanonicalTyreModel('P1cintVerde', PIRELLI_WINTER)).toEqual({
      key: 'p1cintverde',
      display: 'P1cintVerde',
      known: false,
    });
    expect(resolveCanonicalTyreModel('S-ZERO', PIRELLI_WINTER)).toEqual({
      key: 's-zero',
      display: 'S-ZERO',
      known: false,
    });
  });

  test('ключи уникальны; алиас не дублирует display по lower', () => {
    for (const catalog of [
      PIRELLI_SUMMER_TYRE_MODELS,
      PIRELLI_WINTER_TYRE_MODELS,
    ]) {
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

describe('resolveCanonicalTyreModel — Pirelli зима', () => {
  test.each([
    [
      'Scorpion Zero All Season',
      'Scorpion Zero All Season',
      'scorpion zero all season',
    ],
    [
      'Scorpion Zero All-Season',
      'Scorpion Zero All Season',
      'scorpion zero all season',
    ],
    [
      'Scorpion Zero All Season Noise cancelling system',
      'Scorpion Zero All Season Noise cancelling system',
      'scorpion zero all season noise cancelling system',
    ],
    ['W-CHRO', 'Pirelli Winter Chrono', 'pirelli winter chrono'],
    ['CINTURATO WINTER', 'Winter Cinturato', 'winter cinturato'],
    ['SCORPION WINTER ✩ 2024', 'Scorpion Winter (2024г)', 'scorpion winter (2024г)'],
    ['SCORPION WINTER (N0)', 'Scorpion Winter', 'scorpion winter'],
    ['WINTER SOTTOZERO III ✩', 'Winter Sottozero III', 'winter sottozero iii'],
  ])('%s → %s', (raw, display, key) => {
    expect(resolveCanonicalTyreModel(raw, PIRELLI_WINTER)).toEqual({
      key,
      display,
      known: true,
    });
  });

  test('зимний Zero All Season не сливается с ncs', () => {
    expect(
      resolveCanonicalTyreModel('Scorpion Zero All Season', PIRELLI_WINTER).display
    ).not.toBe('Scorpion Zero All Season Noise cancelling system');
  });

  test('зимний каталог не знает летние коды Scorpion Zero', () => {
    expect(resolveCanonicalTyreModel('S-ZERO', PIRELLI_WINTER)).toEqual({
      key: 's-zero',
      display: 'S-ZERO',
      known: false,
    });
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

  test('Семисотнов: P1cintVerde → Cinturato P1', () => {
    const [item] = transformSemisotnovTyres(
      {
        Выгрузка_Шины: {
          Шина: [
            {
              Код: '1',
              Бренд: 'Pirelli',
              Модель: 'P1cintVerde',
              Наименование: '175/65R14 Pirelli P1cintVerde 82T',
              Типоразмер: '175/65R14',
              Лето: 'Да',
              Шипы: 'нет',
              Остаток: 4,
              Цена: 5000,
              Фото: '',
            },
          ],
        },
      },
      'ElistaIvanor'
    );
    const card = finalizeTyreIdentity(item);
    expect(card.brand).toBe('Pirelli');
    expect(card.model).toBe('Cinturato P1');
    expect(card.title).toBe('Pirelli Cinturato P1 82T');
  });
});