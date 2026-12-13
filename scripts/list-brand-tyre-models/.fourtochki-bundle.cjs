var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// scripts/list-brand-tyre-models/fourtochki-from-file.js
var import_node_fs = __toESM(require("node:fs"));

// src/app/demoWorkspace.js
var DEMO_WORKSPACE = Object.freeze({
  login: "demo",
  accountId: "demo",
  storeId: "demo"
});
var DEMO_STORE_ID = DEMO_WORKSPACE.storeId;

// src/config/stores.js
var DEFAULT_STORE_PROFILE_ID = "ElistaIvanor";
var STORE_PROFILES = {
  ElistaIvanor: {
    id: "ElistaIvanor",
    displayName: "Ivanor",
    phone: {
      display: "8 937 192-09-59",
      href: "tel:+79371920959"
    },
    pricing: {
      tyreMargins: {
        russian: 15,
        import: 23,
        default: 18
      },
      russianBrands: [
        "\u041A\u0430\u043C\u0430",
        "Viatti",
        "Tunga",
        "Cordiant",
        "Belshina",
        "Voltyre",
        "\u0410\u043B\u0442\u0430\u0439\u0448\u0438\u043D\u0430",
        "\u041A\u0438\u0440\u043E\u0432\u0441\u043A\u0438\u0439 \u0428\u0417",
        "Rosava"
      ],
      importBrands: [
        "Ikon",
        "Pirelli",
        "Formula",
        "Gislaved",
        "Nokian Tyres",
        "Torero",
        "Kumho",
        "Hankook",
        "Michelin",
        "Bridgestone",
        "Continental",
        "Goodyear",
        "Yokohama",
        "BFGoodrich",
        "Dunlop",
        "Marshal",
        "Laufenn",
        "Matador",
        "Roadstone",
        "Tigar",
        "Toyo",
        "Nexen",
        "Petlas"
      ],
      discMargin: 20
    }
  }
};
function getStoreProfile(storeId) {
  const id = String(storeId ?? "").trim();
  if (id === DEMO_STORE_ID) return null;
  if (id && Object.prototype.hasOwnProperty.call(STORE_PROFILES, id)) {
    return STORE_PROFILES[id];
  }
  return STORE_PROFILES[DEFAULT_STORE_PROFILE_ID];
}

// src/services/dataTransformers.js
function resolvePricing(storeId) {
  const profile = getStoreProfile(storeId);
  return (profile ?? STORE_PROFILES[DEFAULT_STORE_PROFILE_ID]).pricing;
}
var getMargin = (brand, storeId) => {
  const brandNormalized = brand.trim().toLowerCase();
  const pricing = resolvePricing(storeId);
  if (pricing.russianBrands.find((b) => b.toLowerCase() === brandNormalized)) {
    return pricing.tyreMargins.russian;
  }
  if (pricing.importBrands.find((b) => b.toLowerCase() === brandNormalized)) {
    return pricing.tyreMargins.import;
  }
  return pricing.tyreMargins.default;
};
var calculateSellingPrice = (price, margin) => {
  if (!price || price <= 0) return 0;
  const sellingPrice = price * (1 + margin / 100);
  return Math.round(sellingPrice);
};

// src/services/suppliers/shared/brandCanonical.js
var BRAND_CANON = [
  { key: "kama", display: "\u041A\u0430\u043C\u0430", aliases: ["KAMA", "\u041A\u0430\u043C\u0430 \u0415\u0432\u0440\u043E"] },
  { key: "viatti", display: "Viatti", aliases: [] },
  { key: "tunga", display: "Tunga", aliases: [] },
  { key: "cordiant", display: "Cordiant", aliases: [] },
  { key: "belshina", display: "\u0411\u0435\u043B\u0448\u0438\u043D\u0430", aliases: ["\u0411\u0415\u041B\u0428\u0418\u041D\u0410"] },
  { key: "voltyre", display: "\u0412\u043E\u043B\u0442\u0430\u0438\u0440", aliases: [] },
  { key: "altaishina", display: "\u0410\u043B\u0442\u0430\u0439\u0448\u0438\u043D\u0430", aliases: ["\u0410\u0428\u041A", "\u0410\u043B\u0442\u0430\u0439"] },
  { key: "kirovskiy shz", display: "\u041A\u0438\u0440\u043E\u0432\u0441\u043A\u0438\u0439 \u0428\u0417", aliases: [] },
  { key: "rosava", display: "Rosava", aliases: [] },
  { key: "ikon", display: "Ikon", aliases: ["IKON TYRES"] },
  { key: "pirelli", display: "Pirelli", aliases: [] },
  { key: "formula", display: "Formula", aliases: ["Pirelli Formula"] },
  { key: "gislaved", display: "Gislaved", aliases: [] },
  { key: "nokian tyres", display: "Nokian Tyres", aliases: [] },
  { key: "torero", display: "Torero", aliases: [] },
  { key: "kumho", display: "Kumho", aliases: [] },
  { key: "hankook", display: "Hankook", aliases: [] },
  { key: "michelin", display: "Michelin", aliases: [] },
  { key: "bridgestone", display: "Bridgestone", aliases: [] },
  { key: "continental", display: "Continental", aliases: [] },
  { key: "goodyear", display: "Goodyear", aliases: [] },
  { key: "yokohama", display: "Yokohama", aliases: [] },
  { key: "bfgoodrich", display: "BFGoodrich", aliases: [] },
  { key: "dunlop", display: "Dunlop", aliases: [] },
  { key: "marshal", display: "Marshal", aliases: [] },
  { key: "laufenn", display: "Laufenn", aliases: ["Hankook Laufenn"] },
  { key: "matador", display: "Matador", aliases: [] },
  { key: "roadstone", display: "Roadstone", aliases: [] },
  { key: "tigar", display: "Tigar", aliases: [] },
  { key: "toyo", display: "Toyo", aliases: [] },
  { key: "nexen", display: "Nexen", aliases: [] },
  { key: "petlas", display: "Petlas", aliases: [] },
  { key: "hifly", display: "Hifly", aliases: [] },
  { key: "roadx", display: "RoadX", aliases: ["Sailun RoadX"] },
  { key: "linglong leao", display: "LingLong Leao", aliases: ["LEAO", "LingLong"] },
  { key: "kavir", display: "Kavir", aliases: ["KAVIR TIRE"] },
  { key: "contyre", display: "Contyre", aliases: [] },
  { key: "atlander", display: "Atlander", aliases: [] },
  { key: "roadmarch", display: "Roadmarch", aliases: [] },
  { key: "roadcruza", display: "Roadcruza", aliases: [] },
  { key: "bars", display: "Bars", aliases: [] },
  { key: "nortec", display: "NorTec", aliases: [] },
  { key: "powertrac", display: "Powertrac", aliases: [] },
  { key: "westlake", display: "Westlake", aliases: [] },
  { key: "goodride", display: "Goodride", aliases: [] },
  { key: "tracmax", display: "Tracmax", aliases: [] },
  { key: "blackarrow", display: "Blackarrow", aliases: [] },
  { key: "royal black", display: "Royal Black", aliases: [] },
  { key: "yazd", display: "Yazd", aliases: [] },
  { key: "trebl", display: "TREBL", aliases: [] },
  { key: "neo", display: "NEO", aliases: [] },
  { key: "scad", display: "SCAD", aliases: ["\u0441\u043A\u0430\u0434", "skad", "skad original"] },
  { key: "alcasta", display: "Alcasta", aliases: [] },
  { key: "asterro", display: "Asterro", aliases: [] },
  { key: "carwel", display: "Carwel", aliases: [] },
  { key: "khomen wheels", display: "Khomen Wheels", aliases: ["khomen"] },
  { key: "k&k", display: "K&K", aliases: ["\u043A\u0438\u043A", "k&amp;k"] },
  { key: "ifree", display: "iFree", aliases: [] },
  { key: "accuride", display: "ACCURIDE", aliases: ["Accuride Wheels"] },
  { key: "d&p", display: "D&P", aliases: ["d&amp;p"] },
  { key: "kronprinz", display: "Kronprinz", aliases: [] },
  { key: "mefro", display: "MEFRO (\u0410\u043A\u043A\u0443\u0440\u0430\u0439\u0434/KRONPRINZ)", aliases: ["mefro"] },
  { key: "lemmerz", display: "Lemmerz", aliases: [] },
  { key: "yamato segun", display: "Yamato Segun", aliases: [] }
];
var collapseSpaces = (value) => value.trim().replace(/\s+/g, " ");
var emptyBrand = () => ({ key: null, display: null, known: false });
var aliasIndex = /* @__PURE__ */ new Map();
for (const entry of BRAND_CANON) {
  const tokens = [entry.display, ...entry.aliases];
  for (const token of tokens) {
    const folded = collapseSpaces(String(token)).toLowerCase();
    const prev = aliasIndex.get(folded);
    if (prev && prev.key !== entry.key) {
      throw new Error(
        `\u041A\u043E\u043B\u043B\u0438\u0437\u0438\u044F \u0430\u043B\u0438\u0430\u0441\u0430 \u0431\u0440\u0435\u043D\u0434\u0430 \xAB${folded}\xBB: ${prev.display} \u0438 ${entry.display}`
      );
    }
    aliasIndex.set(folded, entry);
  }
}
function resolveCanonicalBrand(rawBrand) {
  if (typeof rawBrand !== "string") {
    return emptyBrand();
  }
  const trimmed = collapseSpaces(rawBrand);
  if (!trimmed) {
    return emptyBrand();
  }
  const entry = aliasIndex.get(trimmed.toLowerCase());
  if (entry) {
    return { key: entry.key, display: entry.display, known: true };
  }
  return { key: trimmed.toLowerCase(), display: trimmed, known: false };
}

// src/services/suppliers/shared/deriveModel.js
var normalizeModelText = (model) => {
  const text = String(model ?? "").trim();
  return text || null;
};
var joinBrandAndModel = (brand, model) => {
  const brandStr = String(brand ?? "").trim();
  const modelStr = String(model ?? "").trim();
  if (!modelStr) return brandStr;
  if (!brandStr) return modelStr;
  const escaped = brandStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (new RegExp(`^${escaped}(?=\\s|$)`, "i").test(modelStr)) {
    return modelStr;
  }
  return `${brandStr} ${modelStr}`;
};

// src/services/suppliers/4tochki/transformers.js
var parseSeason = (season) => season === "\u0417\u0438\u043C\u043D\u044F\u044F" ? "w" : "s";
var parseSpikes = (spikes) => spikes === "\u0414\u0430";
var parseRunflat = (value) => String(value ?? "").trim().toUpperCase().includes("\u0414\u0410");
var parseRestKrd = (value) => {
  if (typeof value === "number" && !Number.isNaN(value)) {
    return value;
  }
  const str = String(value ?? "").trim();
  if (!str) {
    return 0;
  }
  if (/более/i.test(str)) {
    const match = str.match(/\d+/);
    return match ? Number(match[0]) : 0;
  }
  const num = Number(str);
  return Number.isNaN(num) ? 0 : num;
};
var transformTyres = (rawData, storeId) => {
  if (!rawData.tires || !Array.isArray(rawData.tires)) {
    throw new Error("\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u0430 \u0434\u0430\u043D\u043D\u044B\u0445 \u043E\u0442 \u0424\u043E\u0440\u0442\u043E\u0447\u0435\u043A");
  }
  return rawData.tires.map((tyre) => {
    const normalizedBrand = resolveCanonicalBrand(tyre.brand).display;
    const model = normalizeModelText(tyre.model);
    const margin = getMargin(normalizedBrand, storeId);
    const sellingPrice = calculateSellingPrice(tyre.price_krd, margin);
    const newTitle = `${joinBrandAndModel(normalizedBrand, model)} ${tyre.load_index}${tyre.speed_index}`.replace(/\s+/g, " ").trim();
    const normalizeDiameter = (diameter) => {
      let d = String(diameter).replace(/Z/gi, "");
      d = d.trim();
      if (/^[-—–]/.test(d)) {
        d = "R" + d.replace(/^[-—–]+/, "");
      }
      return d;
    };
    const parseTyresDiameter = normalizeDiameter(tyre.diameter);
    const sizeTitle = `${tyre.width}/${tyre.height}${parseTyresDiameter}`;
    return {
      id: `fourtochki_${tyre.cae}`,
      code: tyre.cae,
      brand: normalizedBrand,
      model,
      width: tyre.width,
      profile: tyre.height,
      diameter: parseTyresDiameter,
      season: parseSeason(tyre.season),
      spikes: parseSpikes(tyre.thorn),
      amount: parseRestKrd(tyre.rest_krd),
      title: newTitle,
      sizeTitle,
      price: tyre.price_krd,
      websitePrice: tyre.price_krd_rozn,
      sellingPrice,
      photoUrl: tyre.img_big_my,
      runflat: parseRunflat(tyre.runflat),
      supplier: "\u0424\u043E\u0440\u0442\u043E\u0447\u043A\u0438"
    };
  });
};

// scripts/list-brand-tyre-models/fourtochki-from-file.js
async function main() {
  const filePath = process.argv[2];
  const brand = process.argv[3] || "Ikon";
  const season = process.argv[4] || "s";
  const raw = JSON.parse(import_node_fs.default.readFileSync(filePath, "utf8"));
  const items = transformTyres(raw, "ElistaIvanor");
  const counts = /* @__PURE__ */ new Map();
  const rawBrands = /* @__PURE__ */ new Set();
  for (const tyre of items) {
    if (tyre.brand !== brand || tyre.season !== season) continue;
    const name = tyre.model == null || tyre.model === "" ? "(\u043F\u0443\u0441\u0442\u043E)" : String(tyre.model);
    counts.set(name, (counts.get(name) || 0) + 1);
  }
  for (const tyre of raw.tires || []) {
    const b = String(tyre.brand ?? "").trim();
    if (/ikon/i.test(b)) rawBrands.add(b);
  }
  const models = [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "en", { sensitivity: "base" })).map(([name, positions]) => ({ name, positions }));
  console.log(
    JSON.stringify(
      {
        source: filePath,
        brand,
        season,
        rawBrandSpellings: [...rawBrands].sort(),
        uniqueModels: models.length,
        totalPositions: models.reduce((sum, m) => sum + m.positions, 0),
        models
      },
      null,
      2
    )
  );
}
main().catch((error) => {
  console.error(error);
  process.exit(1);
});
