# Тестовые наборы

::: tip Статус: проверено по коду
73 test-файла перечислены в разделах ниже и входят в корневой `npm test`. Ещё один тестовый файл `yandex/catalog-sync` запускается отдельной cloud-командой. Карта трассировки контрактов — [contract-catalog](/11-testing/contract-catalog).
:::

## Инструменты

| Инструмент | Назначение |
| --- | --- |
| Jest (CRA) | Runner |
| Testing Library | Component/integration |
| fake-indexeddb | IDB в Node |
| user-event | UI interactions |

Setup: `src/setupTests.js`. CI: `.github/workflows/test.yml`.

---

## Auth (6 файлов)

| Файл | Инварианты |
| --- | --- |
| `auth/crypto.test.js` | HMAC, wrap/unwrap roundtrip |
| `auth/session.test.js` | login/restore/logout, verifier list |
| `auth/workspace.test.js` | storeId resolution |
| `auth/AuthContext.test.jsx` | Provider lifecycle |
| `auth/useLogout.test.jsx` | logout sequence |
| `auth/useLogout.cartPolicy.test.jsx` | flush/detach policy |

**Учебные страницы:** [Auth model](/04-auth/client-auth-model), [Races](/04-auth/races-and-logout).

---

## Cart (7 файлов)

| Файл | Инварианты |
| --- | --- |
| `cart/cartUtils.test.js` | reconcile, pricing, sellability |
| `cart/cartStorage.test.js` | envelope v3 parse/write |
| `cart/cartSync.test.js` | multitab broadcast |
| `cart/legacyCartMigration.test.js` | legacy keys |
| `cart/CartContext.test.jsx` | CRUD, namespace, silent legacy migrate |
| `cart/CartReconciliationHost.test.jsx` | post-snapshot reconcile |

**Страницы:** [Cart domain](/09-cart/cart-domain-and-storage), [Reconciliation](/09-cart/catalog-reconciliation).

---

## App / Routing (6 файлов)

| Файл | Инварианты |
| --- | --- |
| `app/paths.test.js` | login redirect safety, `/demo*` prefix, unmatched → `/demo/tyres` |
| `app/appMode.test.js` | `isDemo(pathname)`, `canUseApp` без глобального флага |
| `app/AppShellContext.test.jsx` | catalogBootstrapPhase, шторка, сброс workspace, retry; progress не меняет identity Context |
| `app/catalogBootstrap.test.js` | label прогресса; `hideBytesLabel` без МБ |
| `App.routing.test.jsx` | guards, login modal, guest `/demo` без login, guest `/tyres` → `/?login=1` |
| `App.catalogDualMount.test.jsx` | hidden/inert panels |

**Страницы:** [Routes](/03-routing-shell/routes-and-login-modal), [Dual-mount](/03-routing-shell/dual-mount-catalog).

---

## Catalog domain (15 файлов)

| Группа | Файлы | Фокус |
| --- | --- | --- |
| search | `searchFormFilters.test.js`, `searchFormCascade.test.js`, `tyreProductGroup.test.js` | form → filters; skip/debounce/spinner; invalidate reset; settle skip if unmounted; search timeout; отпечаток и группы шин |
| core | `isIkonBrand`, `resolveCatalogModel`, `mergePreferred*` | pure domain |
| showcase | `getCatalogShowcase`, `buildTire/Disc`, `scoring`, `showcaseSeed`, `ikonSeasonHits`, `preferredCandidates` | vitrine algorithms |
| misc | `catalogRevalidation.test.js` | **test-local algorithm copy** — не production contract |

**Страницы:** [Showcase](/08-search-showcase/showcase-selection), [Search](/08-search-showcase/tire-and-disc-search).

---

## Components (20 файлов)

| Файл | Инварианты |
| --- | --- |
| `SiteHeader.test.jsx` | cart badge, auth links, нет «Войти»/«Выйти» на `/demo*`, телефон `/` и `/demo*` = `SITE_PHONE`, staff = профиль Иванор / бренд `Ivanor` на demo, нет стрелок nav без overflow |
| `SiteFooter.test.jsx` | нет «Войти»/«Выйти» на `/demo*`; на `/` «Войти» и `SITE_PHONE`; staff — бренд/телефон профиля Иванор; `/demo*` — бренд Иванор + `SITE_PHONE` |
| `LandingPage.test.jsx` | все «Посмотреть демо» enabled → `/demo`; «Открыть демо» на CTA; «Войти» на странице; H2 второго–шестого слайдов, Telegram и `SITE_PHONE.ctaDisplay`; 6 snap-слайдов |
| `landingSnap.test.js` | nearest snap, duration cap, inner overflow, typing target |
| `CatalogItemModalWindow.test.jsx` | лейбл «Размер»; у discs «Цвет» сразу после размера (пусто → «—»); у tyres поля «Цвет» нет |
| `TiresSearchParameters.searchRace.test.jsx` | stale request discard, spinner, skip facets, reset during pending, pending не blank, timeout, StrictMode settle |
| `TiresSearchParameters.mobileFilters.test.jsx` | stacked «Фильтры» ↔ панель; idle/open/find/reset/background; sidebar/horizontal без кнопки |
| `TiresSearchParameters.spikesControl.test.jsx` | stacked Radio.Group шипов; mapping Все/`null`, Шипы/`true`, Без шипов/`false`; horizontal остаётся Select |
| `TiresSearchParameters.brandFilter.test.jsx` | stacked/sidebar brand sheet + «Готово»; Enter не сабмитит форму; clear без открытия sheet; horizontal Select; inert dual-mount |
| `useCatalogSearchFormLayout.test.js` | пороги stacked / sidebar / horizontal (диски как эталон плотности) |
| `catalogSelectPopupScrollLock.test.js` | acquire/release refcount, unmount, restore слушателей; lock на 767/900/1099, не на 1100+; композиция с brand mouseleave |
| `DiscsSearchParameters.searchRace.test.jsx` | stale request discard, spinner, skip facets, reset during pending, pending не blank, timeout, StrictMode settle |
| `DiscsSearchParameters.mobileFilters.test.jsx` | тот же stacked-контракт «Фильтры», что у шин |
| `DiscsSearchParameters.rangeSelect.test.jsx` | связанные Select ЦО от/до: после выбора «от» в «до» нет меньших; clear возвращает полный facet-список |
| `DiscsSearchParameters.brandFilter.test.jsx` | диски подключают тот же brand sheet; чекбокс пишет `brand`; «Готово» не вызывает поиск |
| `filterDiscRangeSelectOptions.test.js` | UI-фильтр опций range: пустой other, inclusive ≥/≤, дробные ЦО, отрицательный ET |
| `CatalogShowcase.appLog.test.jsx` | error logging on showcase fail |
| `CatalogShowcase.bootstrap.test.jsx` | пустой store / loading → skeleton; Empty «Каталог ещё загружается» отсутствует; notify только на settled полках |
| `CatalogBootstrapOverlay.test.jsx` | шторка на blocking/error, нет на idle/ready, Escape не закрывает, indeterminate-спиннер вокруг статичного %/МБ без линейного бара и без fill 0–100, staff МБ при неизвестном Content-Length, demo % без МБ, обычная загрузка без текста про другую вкладку, error без кольца и бара, waitForShowcase держит до витрины затем fade |
| `CatalogResultsFade.test.jsx` | delayed unmount 50ms, reduced-motion сразу |

**Страница:** [Async race guards](/08-search-showcase/async-race-guards).

---

## Services / IDB / Sync (24 файла)

| Файл | Инварианты |
| --- | --- |
| `indexedDBService.test.js` | schema, basic CRUD |
| `indexedDBService.fakeIndexedDB.test.js` | snapshot apply transaction |
| `indexedDBService.searchFilters.test.js` | post-filter semantics |
| `catalogIdb/catalogFacetOptions.test.js` | facet aggregation |
| `catalogIdb/catalogIdbQueries.test.js` | index hint selection |
| `catalogIdb/catalogIdbMemory.test.js` | RAM buckets, compact facet rows |
| `catalogIdb/catalogReadCache.fakeIndexedDB.test.js` | один getAll, width vs season, workspace isolation, warmup обеих категорий, switch во время warmup |
| `catalogIdb/catalogIdbSession.readStoreAll.test.js` | abort hydrate без onsuccess отклоняет Promise; timeout getAll |
| `catalogSync/catalogSnapshotValidation.test.js` | wire validation; секционный `DUPLICATE_ID` → `keepPrevious` |
| `catalogSync/catalogSyncService.test.js` | version gate, stream progress, abort, gzip mismatch |
| `catalogSync/catalogSyncService.commitBoundary.test.js` | atomic commit; битая секция не затирает чужие строки |
| `catalogSync/catalogSyncChannel.test.js` | broadcast |
| `catalogSync/catalogSyncLock.test.js` | lock lease, onWaiting у второго waiter |
| `catalogSync/catalogSyncLock.integration.test.js` | multi-tab writer |
| `catalogSync/CatalogSyncHost.test.jsx` | triggers, pageshow/resume, focus throttle, empty → blocking, non-empty без кадра blocking, ошибка непустого каталога без шторки, onProgress → label, warmup до notify, lock без текста про другую вкладку; на `/demo*` `checkAndSyncCatalog` не вызывается |
| `demoCatalog/demoCatalogService.test.js` | fetch static snapshot, progress от meta.bytes, `hideBytesLabel` |
| `demoCatalog/DemoCatalogHost.test.jsx` | пустой IDB → overlay + download; непустой → без overlay и без повторного fetch |
| `dataTransformers.test.js` | getMargin 15/23/18, discMargin 20 → 1200, изоляция второго storeId, нет `* 1.2` в transformDiscs |
| `suppliers/shared/brandCanonical.test.js` | `resolveCanonicalBrand`, display в getMargin 15/23/18, неизвестные бренды, нет локального `normalizeBrand` |
| `suppliers/shared/modelCanonical.test.js` | Ikon, Yokohama, Formula и Pirelli: алиасы моделей, Formula: лето Energy / Rosso / Energy (2023-2024), зима Ice / Ice FR / Ice FR (2024-2025) / For Winter (2022), Eco C3 vs (2023-2024), IG50 vs IG50 PLUS, Cinturato P1 Verde → Cinturato P1, P7 vs P7 New (P7C2) vs P7 ELT, OEM-хвосты P Zero → P Zero, PZ4 и P-ZERO (PZ4) elt → P Zero (PZ4), Luxury Saloon → P Zero (PZ4) Luxury Saloon, Sports Car → P Zero (PZ4) Sports Car, ncs → P Zero (PZ4) Noise cancelling system, P-ZERO (PZ4) (2019) → P Zero (PZ4) (2019), SCORPION → Scorpion, S-VERD и OEM-хвосты SCORPION VERDE → Scorpion Verde, S-A/T + и SCORPION A/T+ → Scorpion All Terrain Plus, S-ATR → Scorpion ATR, SCORPION MS → Scorpion MS, S-VEas и SCORPION VERDE ALL SEASON → Scorpion Verde All Season, P ZERO ROSSO → P Zero Rosso, CARRIER → Carrier, CINTURATO ALL SEASON SF 2 → Cinturato All Season SF 2, S-ZERO и S-ZERO (MO1) → Scorpion Zero, S-ZERO a → Scorpion Zero Asimmetrico, Scorpion Zero All-Season → Scorpion Zero All Season (лето/зима), Zero All Season ncs отдельно, transformers пишут display |
| `suppliers/shared/finalizeTyreIdentity.test.js` | идемпотентная запись имени шины: Ikon Character Eco 88H, Nordman SX3 отдельно, «год» остаётся после индекса |
| `suppliers/shared/runflatFromSupplierText.test.js` | `applyRunflatToModelText`; Run Flat / `RUN FLAT✩` / RF; FR не runflat |
| `suppliers/semisotnov/transformers.test.js` | шины: код модели (`V107`, `V105S`, `AE51H`, `830P`) не режется; индекс — последний токен `Наименование`, в том числе после `RF` / `б/к` и с `Т`/`Н` |
| `suppliers/ShinaSu/transformers.test.js` | строка без обязательного поля пропускается: нет или пустая `Сезонность` не становится летом; шина и диск без `Цены` пропускаются, остальные остаются; не-массив бросает ошибку |

**Страницы:** [IndexedDB](/05-catalog-storage/indexeddb-schema), [Autosync](/06-catalog-sync/frontend-autosync), [Locks](/06-catalog-sync/locks-and-channels).

---

## Utils / config (2 файла)

`utils/appLog.test.js` — sanitization, expected errors.

`config/stores.test.js` — `getStoreProfile`: ElistaIvanor, `demo` → null, неизвестный → fallback Иванор.

---

## Yandex Cloud (1 файл)

`snapshotCommands.test.js` — `replace` / `keepPrevious` / `purge` rules.

`loadAll.test.js` — `loadSupplierData` отдаёт шины после `finalizeTyreIdentity`, диски не трогает.

::: warning Пробел покрытия
- `supplier-proxy` — без unit tests
- transformers — без golden fixtures
- cloud test suite не в `npm test` корня
:::

---

## Traceability diagram

```mermaid
flowchart LR
  subgraph Auth
    A1[crypto.test]
    A2[session.test]
    A3[AuthContext.test]
  end
  subgraph Sync
    S1[catalogSyncService.test]
    S2[fakeIndexedDB.test]
  end
  subgraph Cart
    C1[cartStorage.test]
    C2[CartReconciliationHost.test]
  end
  Auth --> PagesAuth["страницы 04-auth"]
  Sync --> PagesSync["страницы 06-catalog-sync"]
  Cart --> PagesCart["страницы 09-cart"]
```

## Связанные страницы

- [Стратегия тестирования](/11-testing/test-strategy)
- [Каталог контрактов](/11-testing/contract-catalog)
- [Troubleshooting](/14-development/troubleshooting)
