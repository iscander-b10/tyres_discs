# Поиск шин и дисков

Подробный разбор форм поиска, маппинга значений, matcher-функций IndexedDB и состояний результата. Сквозной сценарий из десяти шагов — на странице [Сквозной поток](/08-search-showcase/end-to-end-flow).

## Границы подсистемы

**Входит:**

- `TiresSearchParameters`, `DiscsSearchParameters`
- `searchFormFilters.js` — form → filters
- `catalogSearchFilters.js` — item ↔ filters matching
- Facets: `getAvailableParameterOptions`, `getAvailableDiscParameterOptions`
- Поиск: `searchTires`, `searchDiscs`
- Группировка шин при чтении выдачи: `tyreProductGroup.js` (не запись в IDB)

**Не входит (ссылки):**

- Showcase — [Алгоритм showcase](/08-search-showcase/showcase-selection)
- Карточки и корзина — [Компоненты каталога](/10-ui/catalog-components)
- Sync и запись IDB — [Жизненный цикл каталога](/06-catalog-sync/catalog-lifecycle)

---

## React-компонент: `TiresSearchParameters`

**Путь:** `src/components/TiresSearchParameters/TiresSearchParameters.jsx`

### Назначение

Панель поиска шин: форма фильтров, загрузка каскадных опций из IndexedDB, запуск поиска, отображение витрины (idle), пустого состояния или списка результатов.

### Место в пользовательском сценарии

Монтируется в `App.js` на маршруте каталога шин. При dual-mount получает `isActive` — неактивная панель «спит», но сохраняет форму и результаты.

### Props

| Prop | Тип | Default | Описание |
| --- | --- | --- | --- |
| `isActive` | `boolean` | `true` | Панель активна; витрина рендерится только при `isActive` |

### Context и hooks

| Hook / Context | Что читает | Зачем |
| --- | --- | --- |
| `useAppShell()` | `clientMode`, `catalogDataVersion`, `workspaceResetKey` | режим клиента, перезагрузка после sync, сброс при смене workspace |
| `Form.useForm()` | instance формы | управление полями |
| `Form.useWatch('season', form)` | текущий сезон | показ фильтра шипов |
| `useCatalogSearchFormLayout(rootRef)` | `data-layout` панели | `horizontal` / `sidebar` / `stacked` по ширине |
| `CatalogBrandFilterControl` | `layout`, `availableBrands`, `isActive` | stacked/sidebar — bottom sheet; `horizontal` — Select + `useCatalogSelectCloseOnMouseLeave` |
| `CatalogMobileFiltersPanel` | `layout`, `isActive`, `open`, `onOpenChange`, `formId` | только `stacked`: кнопка «Фильтры» ↔ та же вертикальная Form; sidebar/horizontal — children без chrome |
| `useMemo` | `widthOptions` | летом — ширины от 135 мм в начале списка |

### Локальное состояние

| State | Начальное | Назначение |
| --- | --- | --- |
| `loadingSearch` | `false` | spinner на кнопке «Найти» |
| `errorSearch` | `null` | текст ошибки для PaginatedCardsList |
| `searchResults` | `null` | `null` = idle/showcase; `[]` = empty; array = группы шин (`groupTyreSearchItems`), не сырые строки IDB |
| `stackedFiltersOpen` | `false` | только `stacked`: панель фильтров открыта. Resize из stacked сбрасывает в `false`; возврат в stacked — снова свёрнуто |
| `searchResetKey` | `0` | сброс title-filter в PaginatedCardsList |
| `availableWidths/Profiles/Diameters/Brands/Suppliers` | `[]` | опции Select |
| `loadingOptions` | `false` | spinner на Select **только пока списки ещё пустые** (первая загрузка). Повторный каскад идёт stale-while-revalidate: предыдущие options остаются на экране |

### Refs (не state, но критичны)

| Ref | Назначение |
| --- | --- |
| `loadRequestIdRef` | guard facets-запросов |
| `searchRequestIdRef` | guard search-запросов |
| `foregroundRequestIdRef` | какой request показал spinner «Найти»; background его не перехватывает |
| `loadingSearchRef` | актуальный loading без stale closure в catch-up effect |
| `optionsReadyRef` | уже были успешные options — не крутить Select повторно |
| `cascadeTimerRef` | debounce каскада ~16 ms |
| `mountedRef` | unmount guard; setup обязан ставить `true` (StrictMode remount сохраняет ref) |
| `workspaceKeyRef` | актуальный workspace в async closure |
| `needsCatchUpRef`, `isActiveRef` | keep-alive / stale catch-up |

### Вычисляемые данные (render guards)

```js
showShowcase = searchResults === null
showSearchEmpty = Array.isArray(searchResults) && searchResults.length === 0 && !loadingSearch
showSearchResults = Array.isArray(searchResults) && searchResults.length > 0
showSpikesFilter = selectedSeason === 'w'
```

### Effects

1. **`[workspaceResetKey]`** — полный reset: форма, результаты, опции, `stackedFiltersOpen=false`, инкремент request ids.
2. **Mounted flag** — setup: `mountedRef.current = true`; cleanup: `false` + инкремент load/search ids + сброс debounce каскада. Без `true` в setup development StrictMode оставляет флаг ложным → «Найти» не settle’ит.
3. **`[catalogDataVersion, workspaceResetKey, isActive]`** — catch-up при активации или обновлении каталога: reload facets + background search если уже были результаты. Background **не** тогглит stacked-панель.
4. **`[isStackedLayout]`** — уход из stacked сбрасывает `stackedFiltersOpen` (sidebar/horizontal всегда показывают форму).

### Обработчики событий

| Handler | Триггер | Действие |
| --- | --- | --- |
| `handleSearch(values, { background })` | submit / chip / catch-up | map → IDB → `groupTyreSearchItems` → setSearchResults. Foreground **не** обнуляет `searchResults` до await: витрина или прошлые результаты остаются. Таймаут 30 с → `errorSearch`. Foreground в `stacked` **закрывает** панель фильтров (без `scrollIntoView` к каталогу). Background / `catalogDataVersion` панель не открывает и не закрывает
| `handleFormChange(changed, all)` | onValuesChange | season/spikes sync; debounce каскада; skip brand/supplier/чекбоксы/spikes (они не меняют size options); auto-resubmit чекбоксов |
| `handleResetFilters` | кнопка сброса | reset form, `searchResults=null`, `loadingSearch=false`, bump `searchRequestIdRef` (in-flight поиск stale), reload facets. **Не** вызывает `searchTires`. В `stacked` открытая панель **остаётся** открытой |
| `handleShowcaseChipClick(chip)` | чип витрины / empty-hint | set width/profile/diameter + `scrollWindowToTop` + search. Форма в `stacked` остаётся свёрнутой |
| `softInvalidateIncompatibleSizeValues` | cascade | drop несовместимых width/profile/diameter |

### Ветви рендеринга

```
div.tires-search-parameters[data-layout][data-mobile-filters-open?]
├─ CatalogMobileFiltersPanel
│  ├─ Button «Фильтры» (только stacked и панель закрыта)
│  └─ Form.search-form (stacked закрыта: `hidden`; sidebar/horizontal — всегда)
└─ div.catalog-search-main (stacked + открытая панель: `hidden`)
   ├─ Alert errorSearch, если есть
   └─ CatalogResultsFade (opacity 50ms, delayed unmount)
      ├─ showShowcase && isActive → CatalogShowcase kind="tires"
      ├─ showSearchEmpty → CatalogSearchEmptyHint
      └─ showSearchResults → PaginatedCardsList
```

`data-layout` задаёт `useCatalogSearchFormLayout` по ширине панели (порог калиброван по более плотной форме дисков). Это **режим панели**, его нельзя путать с Ant Design `Form layout`:

| Режим панели (`data-layout`) | Когда | UI панели | Ant `Form layout` |
| --- | --- | --- | --- |
| `horizontal` | ширина ≥ 1100px | форма сверху на всю ширину, каталог ниже; compact toolbar 32px, подписи скрыты, wrap максимум в ~2 ряда, иконки «Найти»/«Сбросить» | `horizontal` |
| `sidebar` | 769–1099px | вертикальная форма слева (`position: sticky`, ~20.5rem), каталог справа; подписи над полями, размер в 3 колонки, чекбоксы в 2, кнопки на всю ширину; зимние шипы — segmented `Radio.Group` | `vertical` |
| `stacked` | ≤ 768px | по умолчанию полноширинная кнопка «Фильтры» (accent / `currentColor`-иконка `Filters.svg`) + витрина или результаты. Тап открывает **ту же** вертикальную форму (`catalog-search-form-vertical-fields`), каталог скрыт. «Найти»/«Сбросить» — sticky bottom внутри скролла формы (`env(safe-area-inset-bottom)`, `visualViewport` как у brand sheet). Foreground «Найти» закрывает панель (кнопка + каталог), без `scrollIntoView`. «Сбросить» панель не закрывает. Не Drawer и не `document.body.style.overflow = 'hidden'` | `vertical` |

Resize stacked → sidebar/horizontal: форма снова всегда видна, `stackedFiltersOpen` сбрасывается. Обратно в stacked: свёрнуто. Dual-mount: open/closed у каждой панели своё; неактивная `hidden`+`inert` не держит chrome поверх активной. a11y панели: `aria-expanded` на «Фильтры», видимый текст «Фильтры» (не icon-only), hit-area ≥ 44px, Escape закрывает без сабмита (если не открыт brand sheet / Select), фокус в форму при открытии и на триггер при закрытии. `prefers-reduced-motion: reduce` — показ/скрытие без слайда.

В третью строку горизонтальный toolbar не переваливается: как только две строки уже не влезают, включается `sidebar`. На широком десктопе формы слева быть не должно.

### Select dropdown: страница и sidebar-форма не скроллятся

На ширине **ниже 1100px** (`CATALOG_SEARCH_HORIZONTAL_MIN_PX`) — и `stacked` (телефон, ≤ 768px), и `sidebar` (планшет / узкий экран, 769–1099px) — жест прокрутки по длинному списку опций (бренд, ширина, ЦО) должен двигать **только** список, не `window`/`body` и не sticky `.search-form` слева.

Это **не** баг «только мобилки»: порог 768px здесь ни при чём. `getPopupContainer` в `.search-form` нельзя ставить — у sidebar-формы `overflow-y: auto`, popup обрежется. Dropdown по-прежнему порталится в `document.body`.

Два слоя, один shared-контракт (не панели шин/дисков и не AppShell):

1. CSS: `overscroll-behavior: contain` и `-webkit-overflow-scrolling: touch` на `.catalog-search-select-dropdown` и `.rc-virtual-list-holder`. Это дополнение (wheel/Android), на iOS/iPad цепочка жеста всё равно уходит в document или в overflow формы.
2. JS: refcount-lock в `src/components/shared/catalogSelectPopupScrollLock.js`. Пока счётчик открытых popup > 0 и ширина `< 1100`, на `document` стоят `touchmove`/`wheel` (`passive: false`) с `preventDefault`, кроме allowlist-скроллера самого popup (`.catalog-search-select-dropdown` / `.rc-virtual-list-holder`). На границе списка жест не «пробивает» страницу и форму. Класс `catalog-select-popup-open` вешается на `html`. **Не** используется `document.body.style.overflow = 'hidden'` — на iOS/iPad это прыжок страницы и конфликт restore с `CatalogItemModalWindow` / `CatalogBootstrapOverlay`.

Подключение: `catalogSearchSelectProps.onOpenChange` — все catalog Select (включая `SupplierFilterSelect`) без копирования lock в JSX форм. Brand Select спредит `useCatalogSelectCloseOnMouseLeave` **после** `catalogSearchSelectProps`: хук отдаёт прежние `open` / `onOpenChange` / `popupRender` и вызывает lock внутри `onOpenChange` (и при mouseleave), а не перетирает его в ноль. Lock не привязан к `isActive` (dual-mount: обе панели смонтированы, неактивная `hidden`+`inert`). Счётчик открытых popup общий: lock снимается при close, unmount хука и если antd убрал portal dropdown, не вызвав `onOpenChange(false)`.

На `horizontal` (≥ 1100px) слушатели не вешаются: колесо над страницей работает как раньше. CSS contain на dropdown остаётся везде.

Фильтр **бренда** на `sidebar` и `stacked` **не** открывает этот dropdown: `CatalogBrandFilterControl` показывает Ant Design `Drawer` (`placement="bottom"`) с поиском, чекбоксами и «Готово». Для brand-sheet `onCatalogSelectOpenChange` не вызывается — фон лочит overlay Drawer, без `document.body.style.overflow = 'hidden'` (portal в `#root`, не в `body`, чтобы не включился portal `autoLock`). Остальные Select (ширина, диаметр, ЦО, поставщик) по-прежнему идут через `catalogSearchSelectProps` и lock.

#### Бренд: sheet на stacked/sidebar, Select на horizontal

Решение завязано только на `searchFormLayout` панели, не на user-agent.

| Layout | UI | Закрытие | Enter / IME |
| --- | --- | --- | --- |
| `horizontal` | Ant Design `Select` `mode="multiple"` + `catalogSearchSelectProps` + `useCatalogSelectCloseOnMouseLeave` | mouseleave по панели опций, клик снаружи, clear | поиск внутри dropdown, как раньше |
| `sidebar`, `stacked` | то же поле-trigger (placeholder, `maxTagCount="responsive"`, `allowClear`, `loading`, `aria-label="Бренд"`), но dropdown не открывается; тап открывает sheet | «Готово», маска, Escape; swipe-down — только если его даёт Drawer. **Не** закрывается от скролла страницы/формы | поле поиска **внутри** sheet: `enterKeyHint="search"`, Enter / «Поиск» — только фильтр списка и/или blur (`preventDefault` + `stopPropagation`), форма «Найти» не уходит |

Мультивыбор в sheet сразу пишет Form.Item `brand` (массив строк), без отложенного Apply. «Готово» только закрывает sheet. Clear на trigger сбрасывает `brand` и не открывает sheet. На trigger combobox-input не фокусируется (клавиатура до открытия sheet недопустима).

a11y: Drawer `role="dialog"`, фокус внутрь при открытии, restore на trigger при закрытии. Dual-mount: неактивная панель `hidden`+`inert` и `isActive={false}` — sheet с неё не открывается, закрытый Drawer не монтируется (лишнего portal нет).

Клавиатура IME: `visualViewport` добавляет padding снизу, список и «Готово» остаются достижимы. Скролл только списка опций (`overscroll-behavior: contain`).

Смены витрина ↔ empty ↔ список — целиком, без stagger полок/карточек и без translate. `prefers-reduced-motion: reduce` — мгновенная смена.

### Ant Design

`Form`, `Select`, `Button`, `Radio.Group`, `Checkbox`; фильтр бренда — `CatalogBrandFilterControl` (`Select` на `horizontal`, `Drawer` + `Input` + `Checkbox.Group` на `sidebar`/`stacked`). Stacked chrome — `CatalogMobileFiltersPanel` (кнопка «Фильтры» + та же Form). Иконки через SVG ReactComponent.

Фильтр шипов виден только при `season === 'w'`. В `horizontal` это Select «Все / Шипы / Без шипов» (`allowClear`). В `sidebar` и `stacked` — тот же segmented `Radio.Group`, что сезон шин и тип диска: три равных сегмента, без лейбла сверху, всегда выбран один вариант (default «Все»). Значения формы те же: `true` / `false` / `null`.

### Loading / empty / error

| Состояние | UI |
| --- | --- |
| Loading search | Button `loading`. Гасится в `settleCatalogSearchLoading` (success / error / stale / смена workspace / timeout). `StaleCatalogStoreError` не пишет `errorSearch`. `TimeoutError` пишет `errorSearch` («Каталог не отвечает…») |
| Loading options | Select `loading={loadingOptions}` только до первой успешной загрузки options |
| Empty search | CatalogSearchEmptyHint + чипы «попробуйте» |
| Error | Alert в PaginatedCardsList |
| Idle | CatalogShowcase |

### Связь с сервисами

- `indexedDBService.getAvailableParameterOptions(filters)` — RAM-кэш активного generation, не `getAll` на каждый Select
- `indexedDBService.searchTires(mapTireFormValuesToSearchFilters(values))` — RAM + equality-bucket, не `cursor.continue` по сезону
- `groupTyreSearchItems(dbResults, { supplier })` — после ответа IDB, до `setSearchResults`. Фильтр поставщика уже сузил строки; повторная передача `supplier` оставляет в карточке только прошедшие предложения

### Связанные тесты

- `TiresSearchParameters.searchRace.test.jsx` — stale searchRequestId; сброс во время in-flight гасит spinner и игнорирует поздний ответ; pending «Найти» не blank (витрина остаётся); timeout гасит spinner; рендер в `React.StrictMode` settle’ит «Найти». Layout мокается как `sidebar`, чтобы форма была в DOM
- `TiresSearchParameters.mobileFilters.test.jsx` — stacked idle: «Фильтры» + витрина без полей; открытие скрывает каталог; «Найти» закрывает панель; «Сбросить» не закрывает; background search не тогглит; sidebar/horizontal без кнопки
- `TiresSearchParameters.spikesControl.test.jsx` — stacked Radio.Group шипов; mapping Все/`null`, Шипы/`true`, Без шипов/`false`; в `horizontal` остаётся Select
- `TiresSearchParameters.brandFilter.test.jsx` — stacked/sidebar: sheet без `.catalog-search-select-dropdown`; чекбокс пишет `brand` как array; «Готово» не вызывает поиск; Enter в поиске шита не сабмитит форму; clear на trigger не открывает sheet; `horizontal` — прежний Select dropdown; dual-mount/inert — sheet не с скрытой панели
- `catalogSelectPopupScrollLock.test.js` — refcount popup, ширина stacked/sidebar vs horizontal, unmount, allowlist скроллера, композиция brand mouseleave
- `App.catalogDualMount.test.jsx` — discs не вызывается на вкладке шин

### Пример взаимодействия

Пользователь на телефоне видит кнопку «Фильтры» и витрину. Тап открывает вертикальную форму. Выбирает «Зимние» → появляется фильтр шипов (Radio.Group «Все / Шипы / Без шипов») → выбирает 205/55/R16 → жмёт «Найти» → панель закрывается, сверху снова «Фильтры», ниже каталог (витрина остаётся, пока IDB отвечает, кнопка `loading` на скрытой «Найти») → `searchResults` становится массивом → витрина скрывается → PaginatedCardsList. Без плавного скролла к `.catalog-search-main`. На `horizontal` фильтр шипов — Select; форма всегда на экране.

### Типичные ошибки при изменении

- Не добавить поле в `buildFiltersFromFormValues` → facets не сузятся
- Не обработать season change в `handleFormChange` → spikes останутся от летнего режима
- Убрать `isActive` guard у showcase → две панели одновременно грузят витрину
- Вернуть `season` выше `width` в hints → «Найти» снова сканирует весь сезон
- Забыть `invalidateCatalogSearchRequest` в `handleResetFilters` → spinner «Найти» живёт, пока не settle Promise; поздний ответ может снова заполнить список
- Снова обнулять `searchResults` в foreground `handleSearch` до await → blank UI со spinner, пока IDB/CPU заняты
- Убрать `withCatalogSearchTimeout` → зависший `searchTires`/`searchDiscs` оставляет кнопку `loading` навсегда
- Cleanup `mountedRef=false` без `true` в setup → на `npm start` вечный spinner «Найти»; production-бандл выглядит «исправным»

---

## React-компонент: `DiscsSearchParameters`

**Путь:** `src/components/DiscsSearchParameters/DiscsSearchParameters.jsx`

Структура **идентична** `TiresSearchParameters`, отличия: та же раскладка `data-layout` (порог ширины калиброван по форме дисков).

### Props

Те же: `{ isActive = true }`.

### Поля формы (initialValues)

`diskType` (default `'Литой'`), `diameter`, `pn`, `pcd`, `cbFrom/To`, `widthFrom/To`, `etFrom/To`, `brand[]`, `supplier`, `onlyAmountFrom4`.

### Отличия в логике

| Аспект | Поведение дисков |
| --- | --- |
| `buildFiltersFromFormValues` | всегда `diskType` (default `'Литой'`) + диапазоны; без season |
| `loadAvailableParameters` | `getAvailableDiscParameterOptions` |
| `handleSearch` | `mapDiscFormValuesToSearchFilters` → `searchDiscs` |
| `handleFormChange` | skip если изменились только `brand` или `onlyAmountFrom4`; при `diskType` — soft invalidate с `{ diskType }`; debounce ~16 ms |
| Auto-resubmit | только `onlyAmountFrom4` |
| Showcase chip | patch: diameter, pn, pcd, cbFrom/cbTo; `scrollWindowToTop` перед search |
| `handleResetFilters` | `invalidateCatalogSearchRequest` + `loadAvailableParameters({ diskType: DEFAULT_DISK_TYPE })` |
| Связанные «от/до» | UI-only: `filterDiscRangeSelectOptions` режет опции Select по соседней границе |

### Связанные опции «от / до»

Три пары Select в `.filter-range` (ЦО `cbFrom/cbTo`, ширина `widthFrom/widthTo`, вылет `etFrom/etTo`) читают границы через `Form.useWatch` и показывают не сырой facet-список, а результат `filterDiscRangeSelectOptions` (`src/components/DiscsSearchParameters/filterDiscRangeSelectOptions.js`):

- выбрали «от» = 67 → в «до» только значения **≥ 67** из текущего facet-списка;
- выбрали «до» = 67 → в «от» только значения **≤ 67**;
- обе границы заданы → каждая сторона режет по соседней;
- соседнее поле пусто (`undefined` / `null` / `''`) → полный facet-список;
- сравнение **включительное** через `Number(...)` (дробные ЦО вроде 67.1, отрицательный ET, равенство `от === до`);
- `allowClear` одной границы снова открывает полный список в противоположном Select.

Это **только фильтрация опций Select**. `getAvailableDiscParameterOptions` / `collectDiscFacetOptions` по-прежнему не сужают список ширины/ЦО/вылета собственным range того же измерения — иначе после выбора «от» из самого «от» пропали бы меньшие значения. `softInvalidateIncompatibleValues` сверяет выбранное с полным `availableCb` / `availableWidths` / `availableEt`, а не с урезанным списком соседнего Select. Поиск остаётся inclusive: `matchesDiscRange` проверяет `from <= value <= to`. Чип витрины может выставить `cbFrom === cbTo`. Противоположное поле форма не автосбрасывает: через UI пара `from > to` не появляется.

### Ant Design

Те же: `Radio.Group` «Тип диска» (`Литой` / `Штампованный`, default `'Литой'`) — тот же segmented control, что сезон у шин, без лейбла сверху и без опции «Все». Placeholders «от»/«до», `aria-label`, `allowClear` и `catalogSearchSelectProps` у диапазонов сохраняются. Popup scroll lock тот же shared-модуль, что у шин: на `sidebar` жест по ЦО/ширине не скроллит левую форму. Бренд на `sidebar`/`stacked` — тот же `CatalogBrandFilterControl` (sheet + «Готово»), что у шин.

### Тесты

- `DiscsSearchParameters.searchRace.test.jsx` — stale request id, StaleCatalogStoreError, сброс во время in-flight, pending не blank, timeout, StrictMode settle «Найти». Layout мокается как `sidebar`
- `DiscsSearchParameters.mobileFilters.test.jsx` — тот же stacked-контракт кнопки «Фильтры», что у шин
- `filterDiscRangeSelectOptions.test.js` — пустой other, inclusive `from`/`to`, дробные ЦО, отрицательный ET, `''`/`null`/`undefined`.
- `DiscsSearchParameters.rangeSelect.test.jsx` — после выбора `cbFrom` в dropdown `cbTo` нет меньших значений; после clear полный список возвращается.
- `DiscsSearchParameters.brandFilter.test.jsx` — stacked/sidebar подключают тот же brand sheet; чекбокс пишет `brand`; «Готово» не вызывает `searchDiscs`.

---

## Функция: `mapTireFormValuesToSearchFilters`

**Путь:** `src/catalog/search/searchFormFilters.js`

### Сигнатура

```js
export function mapTireFormValuesToSearchFilters(values = {})
```

### Вход

Объект значений Ant Design Form (все поля, включенные и выключенные чекбоксы).

### Выход

Копия объекта с преобразованными ключами для `matchesTireSearchFilters`.

### Чистота

**Pure function** — без side effects.

### Алгоритм

1. Shallow copy `values`.
2. `spikes === null` → delete `spikes`.
3. `onlyAmountFrom4` → `minAmount: 4`, delete flag.
4. `onlyRunflat` → `runflat: true`, delete flag.
5. Return.

### Пример

```js
// Вход
{ season: 's', width: 205, onlyAmountFrom4: true, onlyRunflat: true, spikes: null }

// Выход
{ season: 's', width: 205, minAmount: 4, runflat: true }
```

### Вызывающие стороны

`TiresSearchParameters.handleSearch`

### Тесты

`searchFormFilters.test.js`

---

## Функция: `mapDiscFormValuesToSearchFilters`

Аналогична шинной, но без `spikes`/`runflat`. Только `onlyAmountFrom4` → `minAmount`.

---

## Модуль: `catalogSearchFilters.js`

**Путь:** `src/services/catalogIdb/catalogSearchFilters.js`

Чистые matcher-функции между item из IDB и объектом filters (после form mapping).

### `isActiveFilterValue(value)`

```js
export const isActiveFilterValue = (value) => { ... }
```

- `undefined`, `null`, `''` → false
- `[]` → false
- иначе → true

**Pure.** Используется в pickEqualityIndex, facets, soft invalidate.

`DiscsSearchParameters.jsx` содержит локальную упрощённую проверку с тем же
именем для сборки partial filters facets. Она проверяет только
`value !== undefined/null/''` и, в отличие от shared helper, не считает `[]`
отдельным неактивным случаем. Сейчас соответствующие поля формы скалярные, но
эти две функции не следует считать одним export-контрактом.

### `matchesTireSearchFilters(item, filters)`

**Сигнатура:** `(item, filters = {}) => boolean`

**Критерии (все должны пройти):**

| Фильтр | Условие |
| --- | --- |
| width, profile | `Number(item.field) === Number(filter)` |
| diameter | `String(item.diameter) === String(filter)` |
| season | `item.season === filters.season` |
| brand | `includes` если массив |
| supplier | точное совпадение если задан |
| spikes | `item.spikes === filters.spikes` если ключ есть |
| runflat | `item.runflat === true` если `filters.runflat === true` |
| minAmount | `Number(item.amount) >= minAmount` |

**Вызывающие:** `catalogIdbSession.searchTires` (RAM filter по equality-bucket)

**Тесты:** `indexedDBService.searchFilters.test.js`

**Пример:**

```js
matchesTireSearchFilters(
  { width: 205, profile: 55, diameter: 'R16', season: 's', amount: 8, spikes: false },
  { season: 's', width: 205, minAmount: 4 }
) // → true
```

### `matchesDiscSearchFilters(item, filters)`

**Критерии:**

| Фильтр | Условие |
| --- | --- |
| brand, supplier, diameter, diskType | string equality |
| pcd, pn | numeric equality |
| widthFrom/To, cbFrom/To, etFrom/To | range inclusive |
| minAmount | как у шин |

**Вызывающие:** `catalogIdbSession.searchDiscs`

### Вспомогательные exports

- `matchesBrandFilter`, `getSingleBrandForIndex` — для index hint и brand[]
- `matchesDiscRange`, `matchesTireDiameter`, `matchesTireNumericField`

---

## Функция: `pickEqualityFilterKey` / `pickEqualityIndex`

**Путь:** `src/services/catalogIdb/catalogIdbQueries.js`

```js
export const pickEqualityFilterKey = (filters, hintOrder) => { ... }
export const pickEqualityIndex = (store, filters, hintOrder) => { ... }
```

### Алгоритм

1. Если нет активных фильтров → `null` / `store.openCursor()` (полный проход).
2. Иначе перебирает `hintOrder` и возвращает **первый** активный equality-hint:
   - `brand` → если ровно один бренд в массиве
   - иначе если фильтр по hint активен → это поле
3. Fallback → полный проход.

`pickEqualityIndex` открывает IDB cursor — это helper для тестов и потенциального cursor-fallback. Production search/facets читают RAM (`catalogIdbMemory.js`): среди тех же hint-полей выбирается **наименьший bucket**, затем JS matcher.

### Index hints

```js
TIRE_SEARCH_INDEX_HINTS = ['width', 'profile', 'diameter', 'brand', 'supplier', 'season']
DISC_SEARCH_INDEX_HINTS = ['diameter', 'pcd', 'pn', 'diskType', 'brand', 'supplier']
```

`season` у шин намеренно последний: форма почти всегда передаёт сезон, и прежний порядок `diameter → season` сканировал все летние/зимние шины, даже когда задана ширина.

---

## Функции поиска в IDB

### `searchTires(filters)` / `searchDiscs(filters)`

**Путь:** `src/services/catalogIdb/catalogIdbSession.js`

| | |
| --- | --- |
| **Вход** | объект filters после form mapping |
| **Выход** | `Promise<object[]>` |
| **Side effects** | при холодном кэше — один readonly `getAll`; дальше только RAM |
| **Early return** | `[]` если database null |
| **Stale guard** | generation / `_dataRevision` read-cache |

**Алгоритм:** см. [Шаг 3](/08-search-showcase/end-to-end-flow#шаг-3-запрос-в-indexeddb).

`searchTires` по-прежнему возвращает плоский список строк. Склейка карточек — следующий шаг, только для шин.

---

## Группировка шин при чтении поиска

**Путь:** `src/catalog/search/tyreProductGroup.js`

IDB и snapshot не меняются: одна строка = один поставщик. Группа существует только в `searchResults` шин. Диски этот модуль не вызывают. Полка витрины по-прежнему передаёт в ту же карточку одну строку: одно предложение рисуется как раньше, пустое состояние поиска не зависит от склейки.

### `buildTyreProductGroupId(item)`

Чистая функция. Справочники брендов и моделей не открывает и title не разбирает: алиас уже схлопнут в строке функцией `finalizeTyreIdentity` до IndexedDB. Ключ читает готовые поля.

Ключ, через разделитель unit separator, в стабильном порядке:

1. `brand` как лежит в строке: trim, lower-case.
2. `model` так же.
3. `width`, `profile`, `diameter`.
4. `loadIndex` и `speedIndex` как лежат в строке.
5. `spikes` и `runflat` как `true` / `false`.
6. `season` `s` или `w`.
7. Признак коммерческой шины: диаметр оканчивается на `C`, либо уже лежащее в строке поле `commercial` / `isCommercial`. Новое поле в snapshot не пишется. Отпечаток группы в snapshot не хранится.
8. Приписка «год» в конце уже записанного `title` (`1` / `0`). Старая резина не склеивается с такой же без этого слова, иначе шапка карточки потеряет пометку.

Пустой бренд, модель, размер или индекс → `null`. Такая строка — группа из одной позиции. Шипы, runflat и сезон по-прежнему обязательны: не boolean или не `s`/`w` → тоже `null`.

Артикул производителя в ключ не входит.

`88H` и `91H` — разные ключи. Шип, runflat и хвостовое «год» тоже. Две уже одинаковые строки с разным регистром склеиваются. Сырой алиас, который не схлопнули до записи, здесь не склеивается. У предложений одной группы `title` совпадает: формула одна, а бренд, модель, индексы и «год» входят в отпечаток.

### `groupTyreSearchItems(items, { supplier })`

| | |
| --- | --- |
| **Вход** | плоский массив строк шин и необязательный `supplier` |
| **Выход** | `{ id, groupId, offers, title, sortPrice }[]` |
| **Порядок групп** | первое появление в массиве поиска |
| **Порядок offers** | сначала `amount > 0`, внутри — розница (`sellingPrice`, иначе `price`) по возрастанию |
| **sortPrice** | минимальная розница среди видимых предложений в наличии; если таких нет — минимальная розница |
| **title** | `title` строки-семени: уже записанное имя каталога, включая индексы и «год», если оно есть (`Ikon Character Eco 88H`, `Yokohama V105T 105T год`) |
| **supplier** | группа остаётся, если прошло хотя бы одно предложение; в `offers` только они |
| **Один поставщик, разные id** | оба предложения остаются |
| **groupId null** | отдельная группа, ни с кем не склеивается |

Дальше `PaginatedCardsList` считает, фильтрует по названию и сортирует эти группы. Пагинация — по карточкам, не по сырым строкам. Поиск по названию смотрит `title` группы и `title` каждого предложения.

**Тесты:** `tyreProductGroup.test.js`

---

## Диаграмма: форма → facets → поиск

```mermaid
sequenceDiagram
  participant User
  participant Form as TiresSearchParameters
  participant Map as searchFormFilters
  participant Facets as getAvailableParameterOptions
  participant RAM as catalogIdbMemory
  participant IDB as IndexedDB
  participant Match as matchesTireSearchFilters

  User->>Form: меняет season/width
  Form->>Facets: buildFiltersFromFormValues
  alt холодный кэш generation
    Facets->>IDB: getAll один раз
    IDB-->>RAM: items + indexes + facetRows
  end
  Facets->>RAM: collectTireFacetOptions(facetRows)
  RAM-->>Form: widths, profiles, ...
  Form->>Form: softInvalidate incompatible

  User->>Form: submit
  Form->>Map: mapTireFormValuesToSearchFilters
  Map-->>Form: filters
  Form->>RAM: searchTires(filters)
  RAM->>Match: bucket + matcher
  RAM-->>Form: плоские строки
  Form->>Form: groupTyreSearchItems, затем setSearchResults (if request current)
```

---

## Сравнение шин и дисков (форма + IDB)

```mermaid
flowchart TB
  subgraph Shared["Общее"]
    A1[Ant Design Form]
    A2[searchRequestIdRef guard]
    A3[map*FormValuesToSearchFilters]
    A4[RAM bucket + pickEqualityFilterKey]
    A5[matches*SearchFilters post-filter]
    A6[PaginatedCardsList]
    A7[CatalogShowcase idle]
  end

  subgraph TireOnly["Только шины"]
    T1[season + spikes + runflat]
    T2[getAvailableParameterOptions]
    T3[softInvalidate size by season]
    T4[groupTyreSearchItems перед списком]
  end

  subgraph DiscOnly["Только диски"]
    D1[diskType + ranges cb/width/et]
    D2[getAvailableDiscParameterOptions]
    D3[skip cascade on brand / onlyAmountFrom4]
  end

  A1 --> T1
  A1 --> D1
  T1 --> T2
  D1 --> D2
  A3 --> A4 --> A5 --> A6
  A5 --> T4
  A1 --> A7
```

---

## Связанные страницы

- [Сквозной поток](/08-search-showcase/end-to-end-flow)
- [Защита от async-гонок](/08-search-showcase/async-race-guards)
- [Запросы, фильтры и facets](/05-catalog-storage/queries-filters-facets)
- [Две панели каталога](/03-routing-shell/dual-mount-catalog)
