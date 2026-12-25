# Сервисы

::: tip Статус: проверено по коду
Production runtime каталога: **sync → validation → IDB**. Legacy supplier load в браузере не входит в основную цепочку.
:::

## 1. Catalog Sync — `src/services/catalogSync/`

### `checkAndSyncCatalog(options?)`

| | |
| --- | --- |
| **Путь** | `catalogSyncService.js` |
| **Сигнатура** | `async function checkAndSyncCatalog({ force = false, storeId, signal, onProgress, onLockWaiting } = {})` |
| **Назначение** | Version gate: meta → snapshot → apply если версия новее |
| **Async** | fetch meta/snapshot, lock, IDB transaction |
| **Side effects** | localStorage version key, IndexedDB, `postCatalogApplied` |
| **Состояние** | `getLocalCatalogVersion` / `setLocalCatalogVersion` per storeId |
| **Внутренние вызовы** | `withCatalogSyncLock`, `validateAndNormalizeCatalogSnapshot`, `applyCatalogSnapshot`, indexedDBService |
| **Ошибки** | `404`/пустой ответ → `skipped`; network, JSON, blocking validation или IDB failure → log + `error`; секционный `DUPLICATE_ID` → `applied`, битая пара supplier+category остаётся `keepPrevious`; abort/stale store → `skipped` |
| **Прогресс** | опциональный `onProgress({ phase, receivedBytes, totalBytes, progress })` на meta / download / parse / apply; `onLockWaiting` когда writer занят, host подпись шторки из-за него не меняет; snapshot читается stream-ом; исключение callback не валит sync |
| **Кто вызывает** | `CatalogSyncHost`, `DemoCatalogHost` (через `fetchCatalogSnapshot`), tests |
| **Тесты** | `catalogSyncService.test.js`, `catalogSyncService.commitBoundary.test.js` |
| **Страница** | [Frontend autosync](/06-catalog-sync/frontend-autosync) |

### `applyCatalogSnapshot(snapshot, options?)`

Сигнатура: `applyCatalogSnapshot(snapshot, { storeId, generation } = {})`. Frontend writer сначала валидирует весь wire snapshot, затем передаёт нормализованные команды в одну общую IDB-транзакцию для `tires`, `discs` и `metadata`. Строковый второй аргумент поддерживается как compatibility-форма `storeId`. Если единственные fatal — `DUPLICATE_ID` секций, команда этой пары supplier+category становится `keepPrevious`/`failed` без items, остальные пишутся, version обновляется. Другой fatal по-прежнему бросает до IDB.

### `validateAndNormalizeCatalogSnapshot(raw)`

Wire JSON → normalized snapshot + validation report. Re-export из `catalogSnapshotValidation.js`.

### Envelope/report helpers

| Export | Контракт | Основная страница |
| --- | --- | --- |
| `validateSnapshotEnvelope(snapshot, collector)` | Проверяет `schemaVersion`, `version`, непустой `suppliers`; не проверяет production `storeId`/`slot` | [Snapshot protocol](/06-catalog-sync/snapshot-protocol-validation) |
| `createValidationReport({ schemaVersion, snapshotVersion, supplierCount, itemCount, normalizedCount, collector, duplicateSections })` | Создаёт итоговый report с counts, warnings/errors, `blockingErrorCount`, `duplicateSections` и `truncated` | [Snapshot protocol](/06-catalog-sync/snapshot-protocol-validation) |
| `reportBlocksCatalogApply(report, commands)` | `true`, если невалидный report нельзя писать в IDB. Секционный `DUPLICATE_ID` при непустых commands возвращает `false` | [Snapshot protocol](/06-catalog-sync/snapshot-protocol-validation) |

Эти helpers не выполняют I/O. Обычно вызывающая сторона использует
`validateAndNormalizeCatalogSnapshot`, а не собирает validation pipeline
вручную.

### `withCatalogSyncLock(storeId, fn, options?)`

Web Locks API + localStorage lease fallback. `options.onWaiting` — lock занят другой вкладкой. **Страница:** [Locks and channels](/06-catalog-sync/locks-and-channels).

### `postCatalogApplied` / `subscribeCatalogApplied`

BroadcastChannel + storage event fallback для multi-tab. **Тесты:** `catalogSyncChannel.test.js`, `catalogSyncLock.integration.test.js`.

### Конфигурация

| Export | Назначение |
| --- | --- |
| `isCatalogSyncConfigured(storeId)` | Есть API base и разрешаемый `storeId` (обычно есть fallback из конфигурации) |
| `getCatalogStoreId(storeId)` | Нормализованный `storeId` с fallback |
| `CATALOG_SYNC_CHECK_SLOTS` | Расписание проверок МСК |
| `msUntilNextSyncCheck(now?)` | ms до ближайшего слота |
| `fetchCatalogSnapshot(url, options)` | Stream download snapshot; `onProgress` с байтами |
| `downloadProgressPercent(received, total)` | 0–99 при известном total |
| `SYNC_PROGRESS` | Константы фаз прогресса |

---

## 1b. Demo catalog — `src/services/demoCatalog/`

### `loadFrozenDemoCatalog(options?)`

| | |
| --- | --- |
| **Путь** | `demoCatalogService.js` |
| **Назначение** | Скачать frozen JSON + meta, validate, один IDB commit, warmup |
| **Сеть** | Static `PUBLIC_URL/demo/` или `REACT_APP_DEMO_*_URL`; не live `/v2/catalog/{storeId}` |
| **Прогресс** | `% = receivedBytes / meta.bytes`; overlay с `hideBytesLabel` |
| **Кто вызывает** | `DemoCatalogHost` |
| **Тесты** | `demoCatalogService.test.js`, `DemoCatalogHost.test.jsx` |
| **Страница** | [Frontend autosync](/06-catalog-sync/frontend-autosync), [how-to](/14-development/update-demo-snapshot) |

Helpers: `resolveDemoSnapshotUrl`, `resolveDemoMetaUrl`, `formatDemoCatalogDate`.

---

## 2. Catalog IndexedDB — `src/services/catalogIdb/`

### Facade: `src/services/indexedDBService.js`

Re-export schema, filters, validation + **default** `catalogIdbSession`.

### `catalogIdbSession` — singleton

Ключевые методы (active path):

| Метод | Сигнатура | Назначение |
| --- | --- | --- |
| `setActiveStore(storeId)` | sync | Привязка DB `CatalogDatabase.<encodeURIComponent(storeId)>` и возврат generation |
| `invalidateActiveStore(storeId?)` | sync | Close + clear active; optional id не даёт отсоединить другой store |
| `ensureCatalogReady()` | async | Open + migration |
| `applyCatalogSnapshot(commands, version)` | async | Atomic apply нормализованных команд + metadata version |
| `warmupCatalogReadCache({ tires, discs, onStep })` | async | Служебный sequential hydrate RAM после cold apply; не для React |
| `searchTires(filters)` | async | RAM bucket + post-filter |
| `searchDiscs(filters)` | async | RAM bucket + post-filter |
| `getAvailableParameterOptions` | async | Facets шин из RAM facet-rows |
| `getAvailableDiscParameterOptions` | async | Facets для дисков |
| `collectTireShowcaseCandidates` | async | RAM pool для витрины (`collectShowcaseCandidatesFromItems`) |
| `collectDiscShowcaseCandidates` | async | RAM pool; `candidateLimit: null` = без ранней отсечки |
| `readCartCatalogItems(keys)` | async | Read-before-add |

**Legacy public API (не основной writer):** `saveTires`, `replaceTiresForSupplier`, `saveDiscs`, …

**Side effects:** IndexedDB read/write; connection cache per storeId.

**Кто вызывает:** sync service, search components, showcase, AddToCart, reconciliation.

**Тесты:** `indexedDBService.test.js`, `indexedDBService.fakeIndexedDB.test.js`,
`catalogIdbQueries.test.js`, `catalogIdbMemory.test.js`,
`catalogReadCache.fakeIndexedDB.test.js`,
`catalogIdbSession.readStoreAll.test.js`.

**Страницы:** [Схема IDB](/05-catalog-storage/indexeddb-schema), [queries/facets](/05-catalog-storage/queries-filters-facets), [lifecycle](/05-catalog-storage/lifecycle-and-migration).

### Вспомогательные модули IDB

| Модуль | Exports (группа) | Назначение |
| --- | --- | --- |
| `catalogSchema.js` | `CATALOG_DB_*`, indexes | Имена stores и версия |
| `catalogIdbMemory.js` | `createCategoryMemory`, `filterIndexedItems` | RAM-индексы активного generation |
| `catalogIdbQueries.js` | `pickEqualityFilterKey`, `collectShowcaseCandidatesFromItems`, hints | Equality-ключ и RAM-витрина |
| `catalogIdbTimeout.js` | `withTimeout`, `TimeoutError` | Hang-guard open/getAll/поиска |
| `catalogSearchFilters.js` | `matchesTireSearchFilters`, … | JS post-filter |
| `catalogFacetOptions.js` | `collectTireFacetOptions`, … | Агрегация options |
| `catalogItemValidation.js` | `prepareCatalogItems`, … | Pre-write validation |

`prepareCatalogItems` и `validateCatalogItemsForSupplier` относятся к legacy/per-supplier write API. Это отдельный контракт от `catalogSnapshotValidation.js`: production snapshot валидируется целиком до единственного commit.

---

## 3. Suppliers — `src/services/suppliers/`

Браузер эти модули для сборки каталога не вызывает. Загрузка пяти прайсов — `yandex/catalog-sync/src/suppliers/loadAll.js`. В `src/services/suppliers/` нет `supplierOrchestrator.js`, `index.js` и `request.js`.

| Модуль | Export | Назначение |
| --- | --- | --- |
| `*/transformers.js` | `transformTyres/Discs` | Raw → unified model. Cloud `transforms.js` их реэкспортирует |
| `shared/brandCanonical.js` | `resolveCanonicalBrand`, `collectUnknownBrands`, `BRAND_CANON` | Канон бренда для `item.brand` и `getMargin` |
| `shared/modelCanonical.js` | `resolveCanonicalTyreModel`, `collectUnknownTyreModels`, реэкспорт справочников | Канон `item.model` шин (Ikon, Yokohama, Pirelli, Formula, Gislaved, …) |
| `shared/tyreModelCatalog/` | `ikon/summer|winter.js`, `yokohama/summer|winter.js`, `pirelli/summer|winter.js`, `gislaved/summer|winter.js`, `aliasIndex.js` | Данные канона модели по бренду и сезону |
| `shared/finalizeTyreIdentity.js` | `finalizeTyreIdentity` | Единственная запись `brand`, `model`, `title`, `loadIndex`, `speedIndex` шины. Вызов: `loadSupplierData` и `normalizeTire` |
| `shared/runflatFromSupplierText.js` | `applyRunflatToModelText`, `modelTextContainsRunflatMarker`, `runflatFromShinaSuTyreRow`, `runflatFromSemisotnovTyreRow`, `stripRunflatMarkersFromModelText` | `runflat` из колонки и текста модели; срез Run Flat/RF до канона |
| `shared/deriveModel.js` | `deriveModelFromTitle`, … | Title parsing |

**Cloud reuse:** `yandex/catalog-sync/src/suppliers/transforms.js` re-export тех же transformers.

**Страницы:** [Адаптеры](/07-suppliers/supplier-adapters), [Transformers](/07-suppliers/transformers).

---

## 4. dataTransformers.js

| Export | Сигнатура | Назначение |
| --- | --- | --- |
| `getMargin(brand, storeId?)` | sync | % маржи шин из профиля магазина |
| `getDiscMargin(storeId?)` | sync | % маржи дисков (`discMargin` профиля) |
| `calculateSellingPrice(price, margin)` | sync | `Math.round(price * (1 + margin / 100))` |

Pure; вызывают supplier transformers при сборке snapshot. Списки брендов и
проценты — в `src/config/stores.js`. UI цену из snapshot не пересчитывает.

---

## Диаграмма сервисного слоя

```mermaid
flowchart LR
  StaffHost[CatalogSyncHost]
  DemoHost[DemoCatalogHost]
  Svc[catalogSyncService]
  DemoSvc[loadFrozenDemoCatalog]
  Val[validateAndNormalize]
  Lock[withCatalogSyncLock]
  IDB[catalogIdbSession]
  Ch[postCatalogApplied]

  StaffHost --> Svc
  Svc --> Lock
  Svc --> Val
  Svc --> IDB
  Svc --> Ch
  DemoHost --> DemoSvc
  DemoSvc --> Svc
  DemoSvc --> Val
  DemoSvc --> IDB
```

## Связанные страницы

- [Изменение catalog sync](/14-development/change-catalog-sync)
- [Изменение IndexedDB](/14-development/change-indexeddb)
- [Справочник: домен](/13-code-reference/domain-modules)
