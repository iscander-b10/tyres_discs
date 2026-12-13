import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

/**
 * loadAll.js тянет трансформеры без расширений в import.
 * Тест бандлит модуль в CJS (xlsx не живёт в ESM-бандле) и зовёт loadSupplierData.
 */

const here = path.dirname(fileURLToPath(import.meta.url));

const rawTyre = (brand, model, sku) => ({
  sku,
  brand,
  model,
  season: 's',
  diameter: 'R16',
  width: 205,
  profile: 55,
  loadIndex: '88',
  speedIndex: 'H',
  price: 5000,
  priceRetail: 6000,
  amountTotal: 4,
  amountDetailed: [{ total: 4 }],
  photoUrl: '',
  pins: false,
  runflat: false,
});

const rawDisc = () => ({
  sku: 'disc-1',
  brand: 'IKON TYRES',
  model: 'X',
  diameter: '16 / 6.5J',
  type: 'Литой / Black',
  pn: 5,
  pcd: '114.3',
  et: 40,
  cb: 66.1,
  price: 1000,
  priceRetail: 1200,
  amountTotal: 2,
  amountDetailed: [{ total: 2 }],
  photoUrl: '',
});

test('loadSupplierData отдаёт шины после finalize и не трогает диски', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'catalog-sync-loadall-'));
  const outfile = path.join(dir, 'loadAll.cjs');
  const previousFetch = globalThis.fetch;
  const envKeys = [
    'SHINSERVICE_TYRES_URL',
    'SHINSERVICE_DISCS_URL',
    'REACT_APP_SHINSERVICE_TYRES_URL',
    'REACT_APP_SHINSERVICE_DISCS_URL',
  ];
  const previousEnv = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]])
  );

  try {
    await esbuild.build({
      entryPoints: [path.join(here, 'suppliers', 'loadAll.js')],
      bundle: true,
      platform: 'node',
      format: 'cjs',
      outfile,
      logLevel: 'silent',
    });

    process.env.SHINSERVICE_TYRES_URL = 'https://example.test/tyres.json';
    process.env.SHINSERVICE_DISCS_URL = 'https://example.test/discs.json';
    delete process.env.REACT_APP_SHINSERVICE_TYRES_URL;
    delete process.env.REACT_APP_SHINSERVICE_DISCS_URL;

    globalThis.fetch = async (url) => {
      const href = String(url);
      if (href.endsWith('/tyres.json')) {
        return {
          ok: true,
          json: async () => ({
            tyre: [
              rawTyre('IKON TYRES', 'Tyres Character Eco', 'a'),
              rawTyre('Ikon', 'Character Eco (Nordman SX3)', 'b'),
              rawTyre('Ikon', 'Nordman SX3', 'c'),
            ],
          }),
        };
      }
      if (href.endsWith('/discs.json')) {
        return { ok: true, json: async () => ({ disk: [rawDisc()] }) };
      }
      throw new Error(`unexpected ${href}`);
    };

    const { loadSupplierData } = createRequire(import.meta.url)(outfile);
    const loaded = await loadSupplierData('shinservice', 'ElistaIvanor');

    assert.deepEqual(
      loaded.tyres.map((item) => ({
        brand: item.brand,
        model: item.model,
        title: item.title,
        loadIndex: item.loadIndex,
        speedIndex: item.speedIndex,
      })),
      [
        {
          brand: 'Ikon',
          model: 'Character Eco',
          title: 'Ikon Character Eco 88H',
          loadIndex: '88',
          speedIndex: 'H',
        },
        {
          brand: 'Ikon',
          model: 'Character Eco',
          title: 'Ikon Character Eco 88H',
          loadIndex: '88',
          speedIndex: 'H',
        },
        {
          brand: 'Ikon',
          model: 'Nordman SX3',
          title: 'Ikon Nordman SX3 88H',
          loadIndex: '88',
          speedIndex: 'H',
        },
      ]
    );
    assert.equal(loaded.tyres[0].sizeTitle, '205/55R16');
    assert.equal(loaded.tyres[0].title.includes('205'), false);
    assert.equal(Object.hasOwn(loaded.discs[0], 'loadIndex'), false);
    assert.equal(Object.hasOwn(loaded.discs[0], 'speedIndex'), false);
    assert.equal(loaded.discs[0].brand, 'Ikon');
    assert.equal(loaded.discs[0].title, 'Ikon X');
  } finally {
    globalThis.fetch = previousFetch;
    for (const key of envKeys) {
      if (previousEnv[key] == null) delete process.env[key];
      else process.env[key] = previousEnv[key];
    }
    await rm(dir, { recursive: true, force: true });
  }
});
