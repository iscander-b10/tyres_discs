# Добавление нового поставщика

::: tip Статус: проверено по коду
Production path: **cloud sync** + shared transformers. Браузерного оркестратора в репозитории нет.
:::

## Обзор pipeline

```mermaid
flowchart LR
  Up[Upstream API] --> Load[loadSupplierData]
  Load --> Tr[transformers.js]
  Tr --> Cloud[runCatalogSync]
  Cloud --> Snap[snapshot.json]
  Snap --> IDB[applyCatalogSnapshot]
```

## Checklist

### 1. Frontend adapter (shared transforms)

```
src/services/suppliers/myvendor/transformers.js  # transformTyres, transformDiscs
```

HTTP живёт в `yandex/catalog-sync/src/suppliers/loadAll.js` (`fetchRaw` + `transform`), не в отдельном `request.js`.

Контракт adapter: см. [Адаптеры](/07-suppliers/supplier-adapters).

Unified item fields должны совпадать с [catalogItemValidation](/05-catalog-storage/indexeddb-schema).

### 2. Cloud load order

`yandex/catalog-sync/src/suppliers/loadAll.js`:

- добавьте key в `SUPPLIER_LOAD_ORDER` и объект в `suppliers` (`fetchRaw` + `transform`)

### 3. Cloud transforms re-export

`yandex/catalog-sync/src/suppliers/transforms.js` — re-export новых `transform*`.

Bundler включает frontend transformers в CF bundle.

### 4. Env variables

Frontend `.env.example`:

```
REACT_APP_MYVENDOR_TYRES_URL=
REACT_APP_MYVENDOR_DISCS_URL=
```

Cloud `.env.example`:

```
MYVENDOR_TYRES_URL=
MYVENDOR_DISCS_URL=
```

### 5. Dev proxy (optional)

`src/setupProxy.js` — если upstream блокирует CORS в dev.

### 6. Gateway (optional)

Если нужен direct large-file route — `apigw.yaml` (как b2b/z34).

### 7. Тесты

- unit tests для transformers (рекомендуется добавить fixtures)
- `snapshotCommands.test.js` pattern для partial fail
- manual invoke CF после deploy

### 8. Документация

- [Адаптеры](/07-suppliers/supplier-adapters)
- [Transformers](/07-suppliers/transformers)
- [Справочник Yandex](/13-code-reference/yandex-functions)

## Важно

- Пустой upstream → **keepPrevious**, не purge ([ADR-003](/adr/003-snapshot-sync)).
- Браузер поставщика не опрашивает: только snapshot. Отдельный `supplierOrchestrator` не заводить.

## Связанные страницы

- [Yandex catalog-sync](/06-catalog-sync/yandex-catalog-sync)
- [Изменение catalog sync](/14-development/change-catalog-sync)
